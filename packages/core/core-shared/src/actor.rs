#[cfg(not(feature = "web"))]
use std::pin::pin;
use std::{fmt, time::Duration};

use futures::{FutureExt, future::FusedFuture};
#[cfg(not(feature = "web"))]
use std::time::Instant;
#[cfg(feature = "web")]
use web_time::Instant;

#[cfg(feature = "web")]
#[allow(unused_imports)]
use crate::dbg;
use crate::state::ChannelInfo;
use crate::{
    SendCommand,
    database::Database,
    error::OrbitError,
    response_channels::{CommandResponse, ResponseChannels},
    state::{Channel, Message, Server, ServerEvent, User},
};
use anyhow::Context;
use futures::{
    SinkExt, StreamExt,
    channel::{
        mpsc::{self, UnboundedSender},
        oneshot,
    },
    stream::FusedStream,
};
use irc_proto::Message as IrcMessage;

#[derive(Debug)]
pub struct ActorMessage {
    pub command: ActorCommand,
    pub reply_tx: Option<oneshot::Sender<CommandResponse>>,
}

#[derive(Debug)]
pub enum ActorCommand {
    GetState,
    GetChannelState(String),
    SignIn {
        nick: String,
        user: String,
        realname: String,
        password: String,
    },
    SignInAnonymous {
        nick: String,
        user: String,
        realname: String,
    },
    Join {
        channel: String,
        password: Option<String>,
    },
    Part {
        channel: String,
    },
    Privmsg {
        text: String,
        target: String,
    },
    AddEventHandler {
        handler: UnboundedSender<ServerEvent>,
    },
    AddErrorHandler {
        handler: UnboundedSender<OrbitError>,
    },
    AddDisconectHandler {
        handler: UnboundedSender<String>,
    },
    RequestHistory {
        channel: String,
        before_msgid: String,
    },
    ClearHistory {
        channel: String,
    },
    GetChannelList,
}

impl ActorCommand {
    pub fn allowed_pre_signup(&self) -> bool {
        matches!(self, ActorCommand::GetState)
            || matches!(self, ActorCommand::SignIn { .. })
            || matches!(self, ActorCommand::SignInAnonymous { .. })
            || matches!(self, ActorCommand::AddEventHandler { .. })
            || matches!(self, ActorCommand::AddErrorHandler { .. })
            || matches!(self, ActorCommand::AddDisconectHandler { .. })
    }
}

pub trait IrcConnection: fmt::Debug {
    type Incoming: FusedStream<Item = anyhow::Result<IrcMessage>> + Unpin;
    type Outgoing: SendCommand;

    fn in_out(self) -> (Self::Incoming, Self::Outgoing);
    fn address(&self) -> &str;
}

#[derive(Debug)]
pub(crate) struct RequestedBatch {
    pub label: Option<String>,
    pub typ: BatchType,
}

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum BatchType {
    Join { target: String },
    JoinHistory { target: String },
    History { target: String },
    ChannelList,
}

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum HistoryPurpose {
    Join,
    History,
}

#[derive(Debug)]
pub(crate) struct CurrentBatch {
    pub id: String,
    pub label: Option<String>,
    pub data: BatchData,
}

#[derive(Debug)]
pub(crate) enum BatchData {
    History {
        purpose: HistoryPurpose,
        target: String,
        messages: Vec<Message>,
    },
    Multiline {
        target: String,
        message: Box<Message>,
    },
    ChannelList {
        list: Vec<ChannelInfo>,
    },
    Join {
        target: String,
    },
    Unhandled,
}

impl CurrentBatch {
    pub fn is_chathistory(&self) -> bool {
        matches!(self.data, BatchData::History { .. })
    }

    pub fn is_channellist(&self) -> bool {
        matches!(self.data, BatchData::ChannelList { .. })
    }

    pub fn is_join(&self) -> bool {
        matches!(self.data, BatchData::Join { .. })
    }
}

#[derive(Default, Clone, PartialEq, Eq)]
pub(crate) enum SaslState {
    #[default]
    Unauthed,
    Requested {
        nickname: String,
        realname: String,
        username: String,
        password: String,
    },
    Authed,
    Guest,
    CapsNegotiated,
}

pub struct IrcActor<C: IrcConnection, DB: Database> {
    pub(crate) cmd_rx: mpsc::UnboundedReceiver<ActorMessage>,
    pub(crate) incoming: C::Incoming,
    pub(crate) outgoing: C::Outgoing,
    pub(crate) state: Server,
    pub(crate) database: DB,
    pub(crate) response_channels: ResponseChannels,
    pub(crate) event_handlers: Vec<UnboundedSender<ServerEvent>>,
    pub(crate) error_handlers: Vec<UnboundedSender<OrbitError>>,
    pub(crate) disconnect_handlers: Vec<UnboundedSender<String>>,

    pub(crate) current_batches: Vec<CurrentBatch>,
    pub(crate) requested_batches: Vec<(RequestedBatch, Instant)>,
    pub(crate) sasl_state: SaslState,
}

impl<C: IrcConnection, DB: Database> IrcActor<C, DB> {
    #[tracing::instrument]
    pub async fn start(
        id: i32,
        connection: C,
        database: DB,
        spawn: fn(IrcActor<C, DB>) -> (),
    ) -> Result<UnboundedSender<ActorMessage>, OrbitError> {
        let address = connection.address().to_string();
        let (incoming, outgoing) = connection.in_out();

        let (cmd_tx, cmd_rx) = mpsc::unbounded();
        let mut actor = Self {
            cmd_rx,
            incoming,
            outgoing,
            state: Server::new(id, address),
            database,
            response_channels: ResponseChannels::default(),
            event_handlers: Default::default(),
            error_handlers: Default::default(),
            disconnect_handlers: Default::default(),
            current_batches: Default::default(),
            requested_batches: Default::default(),
            sasl_state: Default::default(),
        };

        actor.init_cap_request().await?;

        spawn(actor);

        Ok(cmd_tx)
    }

    #[tracing::instrument(skip(self))]
    pub async fn run(mut self) {
        fn create_timeout() -> impl FusedFuture<Output = impl Send> {
            #[cfg(feature = "web")]
            let timeout = gloo_timers::future::TimeoutFuture::new(1000).fuse();
            #[cfg(not(feature = "web"))]
            let timeout = Box::pin(tokio::time::sleep(Duration::from_secs(1)).fuse());

            timeout
        }

        let mut timeout = create_timeout();

        loop {
            futures::select! {
                msg = self.incoming.next() => {
                        match msg {
                            Some(m) => {
                            match m {
                                Ok(m) => self.handle_incoming(m).await.unwrap(),
                                Err(e) => {
                                    self.on_disconnect(e.to_string()).await.unwrap();
                                    break;
                                    }
                            };
                        }
                        None => {
                            self.on_disconnect("Connection Closed".into()).await.unwrap();
                            break;
                        }
                    }
                }
                cmd = self.cmd_rx.select_next_some() => {
                    self.handle_command(cmd).await.unwrap();
                }
                _ = timeout => {
                    self.response_channels.check_timeouts();

                    assert!(
                        self.requested_batches
                            .iter()
                            .all(|(_, creation)| creation.elapsed() < Duration::from_secs(5))
                    );

                    timeout = create_timeout();
                }
            }
        }
    }

    pub(crate) async fn push_batch(
        &mut self,
        pushed_target: String,
        state_message: Message,
    ) -> bool {
        if let Some(batch) = self.current_batches.iter_mut().find(|b| b.is_chathistory())
            && let BatchData::History {
                target, messages, ..
            } = &mut batch.data
        {
            if target.is_empty() {
                *target = pushed_target.clone();
            } else {
                assert_eq!(*target, pushed_target)
            }
            messages.push(state_message);

            return true;
        }

        false
    }

    #[tracing::instrument(err, skip(self))]
    pub(crate) async fn on_event(&mut self, event: ServerEvent) -> Result<(), OrbitError> {
        for handler in &mut self.event_handlers {
            handler.send(event.clone()).await.unwrap();
        }

        Ok(())
    }

    #[tracing::instrument(err, skip(self))]
    pub(crate) async fn on_error(&mut self, error: OrbitError) -> Result<(), OrbitError> {
        for handler in &mut self.error_handlers {
            handler.send(error.clone()).await.unwrap();
        }

        Ok(())
    }

    #[tracing::instrument(err, skip(self))]
    pub(crate) async fn on_disconnect(&mut self, reason: String) -> Result<(), OrbitError> {
        for handler in &mut self.disconnect_handlers {
            handler.send(reason.clone()).await.unwrap();
        }

        Ok(())
    }

    #[tracing::instrument(err, skip(self))]
    pub(crate) async fn init_cap_request(&mut self) -> Result<(), OrbitError> {
        let irc_version = String::from("302");
        self.cap_ls(irc_version)
            .await
            .context("Failed to send CAPS LS")?;

        Ok(())
    }
    pub(crate) async fn request_caps(&mut self) -> Result<(), OrbitError> {
        // XXX: The spec only describes `batch` as a soft dependency of `chathistory` but it is
        // unclear to me how to handle `chathistory` without `batch` and whether servers like that
        // actually exist.
        assert!(!self.state.capabilities.history.has || self.state.capabilities.batch.has);

        let mut enable = Vec::new();
        for cap in [
            "echo-message",
            "labeled-response",
            "message-tags",
            "sasl",
            "draft/message-redaction",
            "draft/metadata-2",
            "draft/chathistory",
            "draft/event-playback",
            "draft/account-registration",
            "draft/multiline",
            "draft/extended-isupport",
            "server-time",
            "batch",
            "draft/webpush",
            "extended-monitor",
            "away-notify",
            "draft/read-marker",
        ] {
            if self
                .state
                .capabilities
                .cap_by_name(cap)
                .map(|c| c.has)
                .unwrap_or(false)
            {
                enable.push(cap);
            }
        }

        if enable.is_empty() {
            self.cap_end().await.context("Failed to send CAP END")?;
        } else {
            self.cap_req(&enable)
                .await
                .context("Failed to send CAP REQ")?;
        }

        Ok(())
    }

    #[tracing::instrument(err, skip(self))]
    pub(crate) async fn sign_in_anonymous(
        &mut self,
        nickname: String,
        username: String,
        realname: String,
    ) -> Result<(), OrbitError> {
        self.nick(nickname.clone())
            .await
            .context("Failed to send NICK")?;
        self.user(username.clone(), String::from("0"), realname.clone())
            .await
            .context("Failed to send USER")?;

        self.state.me = Some(User {
            nickname,
            username: Some(username),
            realname: Some(realname),
            display_name: None,
            description: None,
            profile_picture_url: None,
            bot: false,
        });

        self.sasl_state = SaslState::Guest;

        Ok(())
    }

    #[tracing::instrument(err, skip(self))]
    pub(crate) async fn sign_in(
        &mut self,
        nickname: String,
        username: String,
        realname: String,
        password: String,
    ) -> Result<(), OrbitError> {
        self.sasl_state = SaslState::Requested {
            nickname,
            realname,
            username,
            password,
        };

        Ok(())
    }

    pub(crate) async fn channel_with_messages(
        &mut self,
        target: &str,
    ) -> Result<Channel, OrbitError> {
        let mut channel = self
            .state
            .channels
            .get(target)
            .expect("should exist after just joining")
            .clone();

        channel.messages = self
            .database
            .messages(self.state.id, &channel.metadata.name)
            .await?;

        Ok(channel)
    }

    pub(crate) async fn channel_mut(&mut self, name: String) -> &mut Channel {
        self.state
            .channels
            .entry(name.clone())
            .or_insert_with(|| Channel::new(name))
    }

    pub(crate) async fn user_mut(&mut self, nickname: String) -> &mut User {
        self.state
            .users
            .entry(nickname.clone())
            .or_insert_with(|| User::new(nickname))
    }
}

impl<C: IrcConnection, DB: Database> SendCommand for IrcActor<C, DB> {
    type Error = <C::Outgoing as SendCommand>::Error;
    async fn message(&mut self, command: IrcMessage) -> Result<(), Self::Error> {
        self.outgoing.message(command).await
    }
}

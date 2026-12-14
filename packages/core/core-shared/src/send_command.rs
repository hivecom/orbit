use core::fmt;

use futures::{
    SinkExt,
    channel::mpsc::{self, UnboundedSender},
};
use irc_proto::{CapSubCommand, Command::*, Message as IrcMessage, message::Tag};

#[cfg(feature = "web")]
#[allow(unused_imports)]
use crate::dbg;

pub trait SendCommand {
    type Error: std::error::Error + Send + Sync + 'static;

    fn message(&mut self, command: IrcMessage) -> impl Future<Output = Result<(), Self::Error>>;

    fn command_with_tags(
        &mut self,
        tags: Option<Vec<Tag>>,
        command: irc_proto::Command,
    ) -> impl Future<Output = Result<(), Self::Error>> {
        async {
            self.message(IrcMessage {
                tags,
                prefix: None,
                command,
            })
            .await?;

            Ok(())
        }
    }

    fn command(
        &mut self,
        command: irc_proto::Command,
    ) -> impl Future<Output = Result<(), Self::Error>> {
        async {
            self.command_with_tags(None, command).await?;

            Ok(())
        }
    }

    fn pong(
        &mut self,
        server1: String,
        server2: Option<String>,
    ) -> impl std::future::Future<Output = Result<(), Self::Error>> {
        async { self.command(PONG(server1, server2)).await }
    }

    fn cap_ls(
        &mut self,
        version: String,
    ) -> impl std::future::Future<Output = Result<(), Self::Error>> {
        async {
            self.command(CAP(None, CapSubCommand::LS, Some(version), None))
                .await
        }
    }

    fn cap_req(
        &mut self,
        caps: &[&str],
    ) -> impl std::future::Future<Output = Result<(), Self::Error>> {
        async {
            self.command(CAP(None, CapSubCommand::REQ, None, Some(caps.join(" "))))
                .await
        }
    }

    fn cap_end(&mut self) -> impl std::future::Future<Output = Result<(), Self::Error>> {
        async {
            self.command(CAP(None, CapSubCommand::END, None, None))
                .await
        }
    }

    fn nick(&mut self, nick: String) -> impl std::future::Future<Output = Result<(), Self::Error>> {
        async { self.command(NICK(nick)).await }
    }

    fn sasl(&mut self, req: String) -> impl std::future::Future<Output = Result<(), Self::Error>> {
        async { self.command(AUTHENTICATE(req)).await }
    }

    fn sasl_plain(&mut self) -> impl std::future::Future<Output = Result<(), Self::Error>> {
        async { self.sasl("PLAIN".into()).await }
    }

    fn sasl_abort(&mut self) -> impl std::future::Future<Output = Result<(), Self::Error>> {
        async { self.sasl("*".into()).await }
    }

    fn user(
        &mut self,
        user: String,
        mode: String,
        realname: String,
    ) -> impl std::future::Future<Output = Result<(), Self::Error>> {
        async { self.command(USER(user, mode, realname)).await }
    }

    fn join(
        &mut self,
        channel: String,
        password: Option<String>,
        label: Option<String>,
    ) -> impl std::future::Future<Output = Result<(), Self::Error>> {
        self.command_with_tags(
            label.map(|l| vec![Tag(String::from("label"), Some(l))]),
            JOIN(channel, password, None),
        )
    }

    fn part(
        &mut self,
        channel: String,
        label: Option<String>,
    ) -> impl std::future::Future<Output = Result<(), Self::Error>> {
        self.command_with_tags(
            label.map(|l| vec![Tag(String::from("label"), Some(l))]),
            PART(channel, None),
        )
    }

    fn privmsg(
        &mut self,
        target: String,
        message: String,
        reply: Option<String>,
    ) -> impl std::future::Future<Output = Result<(), Self::Error>> {
        self.command_with_tags(
            reply.map(|r| vec![Tag(String::from("+reply"), Some(r))]),
            PRIVMSG(target, message),
        )
    }

    fn whois(
        &mut self,
        server: Option<String>,
        user: String,
    ) -> impl std::future::Future<Output = Result<(), Self::Error>> {
        async { self.command(WHOIS(server, user)).await }
    }

    fn history(
        &mut self,
        subcommand: ChatHistorySubCommand,
        mut args: Vec<String>,
        label: Option<String>,
    ) -> impl std::future::Future<Output = Result<(), Self::Error>> {
        args.insert(0, subcommand.to_string());

        self.command_with_tags(
            label.map(|l| vec![Tag(String::from("label"), Some(l))]),
            Raw("CHATHISTORY".to_string(), args),
        )
    }

    fn history_before(
        &mut self,
        target: String,
        before: String,
        limit: i32,
        label: Option<String>,
    ) -> impl std::future::Future<Output = Result<(), Self::Error>> {
        async move {
            self.history(
                ChatHistorySubCommand::Before,
                vec![target, before, limit.to_string()],
                label,
            )
            .await
        }
    }

    fn history_latest(
        &mut self,
        target: String,
        since: Option<String>,
        limit: i32,
        label: Option<String>,
    ) -> impl std::future::Future<Output = Result<(), Self::Error>> {
        async move {
            self.history(
                ChatHistorySubCommand::Latest,
                vec![
                    target,
                    since.unwrap_or_else(|| String::from("*")),
                    limit.to_string(),
                ],
                label,
            )
            .await
        }
    }

    fn list(
        &mut self,
        label: Option<String>,
    ) -> impl std::future::Future<Output = Result<(), Self::Error>> {
        self.command_with_tags(
            label.map(|l| vec![Tag(String::from("label"), Some(l))]),
            LIST(None, None),
        )
    }
}

impl SendCommand for UnboundedSender<IrcMessage> {
    type Error = mpsc::SendError;
    async fn message(&mut self, message: IrcMessage) -> Result<(), Self::Error> {
        self.send(message).await?;

        Ok(())
    }
}

pub enum ChatHistorySubCommand {
    Before,
    After,
    Latest,
    Around,
    Between,
    Targets,
}

impl fmt::Display for ChatHistorySubCommand {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Before => write!(f, "BEFORE"),
            Self::After => write!(f, "AFTER"),
            Self::Latest => write!(f, "LATEST"),
            Self::Around => write!(f, "AROUND"),
            Self::Between => write!(f, "BETWEEN"),
            Self::Targets => write!(f, "TARGETS"),
        }
    }
}

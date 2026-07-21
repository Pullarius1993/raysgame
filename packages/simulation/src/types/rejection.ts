export type CommandRejectionReason =
  | "NoActionsRemaining"
  | "UnreachableTile"
  | "OutOfRange"
  | "WrongPhase"
  | "UnknownEntity"
  | "NotImplemented";

export type CommandRejection = {
  readonly rejected: true;
  readonly reason: CommandRejectionReason;
  readonly message: string;
};

export interface IPayload {
  to: string;
  subject: string;
  html: string;
  text: string
}


export interface MailProvider {
  sendEmail(payload: IPayload): Promise<void>;
}

import type 
{ ConnectionConfig, ConnectionStatus, PublishRequest, PublishResult, SocialConnection } from "./SocialConnection.js";

export class RedditConnection implements SocialConnection 
{
  constructor(readonly config: ConnectionConfig) 
  {
    //initialize the connection to Reddit using this.config
  }

  async connect(): Promise<void> 
  {
    //connect to Reddit using this.config
    throw new Error("RedditConnection.connect is not implemented");
  }

  async getStatus(): Promise<ConnectionStatus> 
  {
    //retrieve the current connection status from Reddit using this.config
    throw new Error("RedditConnection.getStatus is not implemented");
  }

  async publish(request: PublishRequest): Promise<PublishResult> 
  {
    //publish the request to Reddit using this.config
    throw new Error("RedditConnection.publish is not implemented");
  }
}

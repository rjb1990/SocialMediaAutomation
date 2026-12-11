import type { ConnectionConfig, ConnectionStatus, PublishRequest, PublishResult, SocialConnection } from "./SocialConnection.js";

export class InstagramConnection implements SocialConnection 
{
  constructor(readonly config: ConnectionConfig) 
  {
    //initialize the connection to Instagram using this.config
  }

  async connect(): Promise<void> 
  {
    //connect to Instagram using this.config
    throw new Error("InstagramConnection.connect is not implemented");
  }

  async getStatus(): Promise<ConnectionStatus> 
  {
    //retrieve the current connection status from Instagram using this.config
    throw new Error("InstagramConnection.getStatus is not implemented");
  }

  async publish(request: PublishRequest): Promise<PublishResult> 
  {
    //publish the request to Instagram using this.config
    throw new Error("InstagramConnection.publish is not implemented");
  }
}

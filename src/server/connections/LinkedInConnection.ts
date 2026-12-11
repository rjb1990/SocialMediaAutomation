import type { ConnectionConfig, ConnectionStatus, PublishRequest, PublishResult, SocialConnection } from "./SocialConnection.js";

export class LinkedInConnection implements SocialConnection 
{
  constructor(readonly config: ConnectionConfig) 
  {
    //initialize the connection to LinkedIn using this.config
  }

  async connect(): Promise<void> 
  {
    //connect to LinkedIn using this.config
    throw new Error("LinkedInConnection.connect is not implemented");
  }

  async getStatus(): Promise<ConnectionStatus> 
  {
    //retrieve the current connection status from LinkedIn using this.config
    throw new Error("LinkedInConnection.getStatus is not implemented");
  }

  async publish(request: PublishRequest): Promise<PublishResult> 
  {
    //publish the request to LinkedIn using this.config
    throw new Error("LinkedInConnection.publish is not implemented");
  }
}

import type { FastifyInstance } from "fastify";
import type { SocialConnection, SocialProvider } from "../connections/SocialConnection.js";

export class ConnectionRouter 
{
  //initialize the connection router with the provided connections
  constructor(readonly connections: Partial<Record<SocialProvider, SocialConnection>>) 
  {
    //store the provided connections for later use
  }

  register(server: FastifyInstance): void 
  {
    //register the routes for managing connections with the provided server instance
    throw new Error("ConnectionRouter.register is not implemented");
  }
}

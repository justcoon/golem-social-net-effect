# golem-social-net-effect

## Overview
This is a simple social networking application built with an agent-based architecture and TypeScript Effect, leveraging Golem Cloud for distributed, stateful agents.

![Architecture Diagram](architecture.png)

*Figure 1: Golem Social Net Application Architecture*

## Architecture Components

### Agents
The application follows a granular agent-based architecture, where different aspects of the system are managed by specialized Golem agents:

#### Stateful Agents (Persistent)
- **User Agent**: Manages user profile information (name, email) and maintains a list of connections (friends and followers).
- **User Index Agent**: Maintains a sharded registry of all user IDs in the system across multiple shards, automatically tracking when new users are created. Uses MD5-based consistent hashing for distribution.
- **Post Agent**: Manages the lifecycle of an individual post, including its content, likes, and a hierarchical comment system.
- **User Posts Agent**: Maintains a registry of all posts created by a specific user.
- **User Timeline Agent**: Stores references to posts that should appear in a user's personal timeline.
- **Timelines Updater Agent**: Orchestrates the distribution of new posts to the timelines of the author and their connections.
- **Chat Agent**: Manages a single chat room, its participants, and its message history (including likes).
- **User Chats Agent**: Maintains a registry of all active chats for a specific user.

#### Ephemeral Agents (View/Computational)
- **User Search Agent**: Performs global user searches by querying all User Index Agent shards in parallel for user IDs and then retrieving user profiles in parallel chunks.
- **User Posts View Agent**: Generates a detailed view of a user's posts by aggregating content from multiple Post Agents.
- **User Timeline View Agent**: Generates a detailed view of a user's timeline by aggregating content from multiple Post Agents.
- **User Timeline Updates Agent**: Implements a long-polling mechanism to provide real-time updates for a user's timeline.
- **User Chats View Agent**: Aggregates full chat content for a user by querying multiple Chat Agents.
- **User Chats Updates Agent**: Implements a long-polling mechanism to provide real-time notification of new messages or chats.

#### Streaming Agents (Durable / Phantom)
- **User Timeline Updates Stream Agent**: Streams live post updates for a user's timeline using Golem Durable Streams (SSE).
- **User Chats Updates Stream Agent**: Streams live chat and message updates for a user using Golem Durable Streams (SSE).

### Frontend
The application includes a web-based frontend built with Vue 3, TypeScript, Vite, and Tailwind CSS, served directly by Golem via the `WebFrontend` HTTP router ([src/web.ts](./src/web.ts)) at [http://localhost:9006/](http://localhost:9006/) when deployed.

For detailed information on how to set up, build, and run the frontend in development mode, including its backend proxy configuration, please refer to the [Frontend README](./frontend/README.md).

### Key Features
- **RESTful API** for all social net operations
- **Stateful Agents** with Golem Cloud managing the state
- **Distributed Agent System** with clear responsibility boundaries

### Communication Flow
The system manages interactions through a mix of synchronous RPC calls and asynchronous invocations:

1. **Request Entry & Routing**:
   - The **API Gateway** acts as the entry point, receiving HTTP REST requests from the frontend.
   - It maps these requests to specific **Golem RPC** calls targeting the appropriate agent (e.g., `/users/{id}` maps to a `User Agent`).

2. **Discovery & Search**:
   - **User Agent** automatically registers new users with the appropriate **User Index Agent** shard based on MD5 hashing when created.
   - **User Search Agent** (ephemeral) queries all **User Index Agent** shards in parallel for all user IDs, then retrieves user profiles in parallel chunks for efficient processing.

3. **Content Aggregation (Materialized Views)**:
   - **View Agents** (User Posts View, User Timeline View) handle complex read operations.
   - They first retrieve a list of post references (IDs and timestamps) from stateful registry agents (**User Posts Agent** or **User Timeline Agent**).
   - They then resolve these references by fetching full content, likes, and comments from multiple **Post Agents** in parallel.

4. **Asynchronous Post Distribution (Fan-out)**:
   - When a **Post Agent** is initialized, it asynchronously invokes the **Timelines Updater Agent**. This is a durable, guaranteed operation.
   - The **Timelines Updater Agent** receives the updates and identifies the author's connections via the **User Agent**.
   - It then performs a fan-out broadcast, adding the post reference to the **User Timeline Agent** of every follower and friend.

5. **Real-time Synchronization**:
   - **Long-Polling**: The **User Timeline Updates Agent** and **User Chats Updates Agent** implement long-polling mechanisms to return new references as soon as they are updated.
   - **Durable Streaming**: The **User Timeline Updates Stream Agent** and **User Chats Updates Stream Agent** provide real-time updates over Golem Durable Streams (Server-Sent Events / SSE) with per-session phantom worker isolation.

6. **Private Messaging & Group Chats**:
   - When a user initiates a chat, a **User Chats Agent** (stateful) initializes a new **Chat Agent**.
   - The **Chat Agent** handles all messages and reactions, and notifies the **User Chats Agent** for each participant whenever an update occurs.
   - Read operations are optimized through the **User Chats View Agent**, which handles parallel resolution of chat metadata and content.

### State Management
All core agents (User, User Index, Post, User Posts, User Timeline) have their state managed by Golem Cloud, ensuring reliability and scalability through the agent-based architecture.


## Quick Start

1. **Prerequisites**:
   - Install [Golem CLI](https://learn.golem.cloud/cli) (version 1.6.6+)
   - Docker and Docker Compose
   - [Running Golem Environment](https://learn.golem.cloud/quickstart#running-golem)

   See [Golem Quickstart](https://learn.golem.cloud/quickstart) for more information.

2. **Start Observability Stack (OpenTelemetry, Jaeger, Prometheus, Grafana)**:
   ```bash
   # Copy environment defaults
   cp .env.example .env

   # Start the OpenTelemetry observability suite
   docker compose up -d
   ```

3. **Build and Deploy**:
   ```bash
   # Deploy with environment variables loaded from .env:
   ./deploy.sh
   
   # Or using golem CLI directly:
   golem build
   golem deploy
   ```

   Once deployed, open [http://localhost:9006/](http://localhost:9006/) in your browser to access the web UI served by `WebFrontend`.

4. **Import Sample Data**:
   For information on importing sample data, see the [Data README](./data/README.md).

## Observability & OpenTelemetry (Tracing & Metrics)

The system includes native OpenTelemetry integration powered by Golem's built-in `golem-otlp-exporter` (version `1.5.0`) plugin configured in `golem.yaml`. It streams automatic invocation spans, agent-to-agent RPC calls, log correlations, and runtime metrics without requiring third-party Node.js SDKs in the WebAssembly component.

| Service            | Protocol / Port           | Default URL                                      | Purpose                                                                    |
| ------------------ | ------------------------- | ------------------------------------------------ | -------------------------------------------------------------------------- |
| **Jaeger UI**      | HTTP `16686`              | [http://localhost:16686](http://localhost:16686) | Distributed tracing waterfall, latency profiling, and RPC call spans        |
| **Prometheus**     | HTTP `9090`               | [http://localhost:9090](http://localhost:9090)   | Time-series metrics engine scraping Golem runtime counters and gauges      |
| **Grafana**        | HTTP `3000`               | [http://localhost:3000](http://localhost:3000)   | Unified dashboards pre-provisioned with Jaeger & Prometheus datasources    |
| **OTel Collector** | HTTP `4318` / gRPC `4317` | `http://localhost:4318`                          | Ingestion endpoint receiving OTLP signals from Golem                       |


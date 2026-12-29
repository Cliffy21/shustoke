# ADR 0001: Modular Monolith API

## Status

Superseded for the active API implementation by [ADR 0002](0002-fastapi-backend.md). This remains historical context for the original NestJS decision.

## Context

The platform is new and must be delivered and operated by a small team initially.

## Decision

NestJS will be implemented as a modular monolith with independently designed domain modules. Microservices will not be introduced until measured scaling or organizational requirements justify the additional operational cost.

## Consequences

This provides clear module boundaries without distributed-system complexity. The inventory and checkout services require transactional database boundaries, making a shared PostgreSQL database appropriate for the initial deployment.

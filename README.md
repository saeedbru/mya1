# A1 Platform

A1 Platform is a project collaboration and management platform for coordinating people, work, and resources. It brings project planning, team communication, shared documents, and progress updates into one workspace so stakeholders can stay aligned throughout a project.

## What it does

- Organizes projects, teams, activities, schedules, and milestones.
- Provides user accounts, role based access, and project visibility controls.
- Supports shared resources and document uploads.
- Includes posts, activity updates, search, notifications, and real time messaging.
- Offers an AI assistant and multilingual interface support.

## Repository layout

- `frontend-new/` — React and TypeScript web application built with Vite and Material UI.
- `backend-new/` — TypeScript backend organized as an API gateway and services for authentication, core project data, media, messaging, search, notifications, and networking.
- `infrastructure/` — Terraform configuration for AWS infrastructure.
- `docs/` — Product and interface design notes.

## Getting started

The frontend and backend have separate setup instructions in their respective README files. The backend uses PostgreSQL and Redis; see its README for local development and service startup details. Infrastructure deployment instructions are in `infrastructure/README.md`.

## Technology

The web application uses React, TypeScript, Vite, Zustand, TanStack Query, and Material UI. Backend services use Node.js and TypeScript, with PostgreSQL and Redis for data and caching. AWS infrastructure is described with Terraform.

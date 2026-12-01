FROM node:20-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY . .

EXPOSE 3007

CMD ["npx", "vite", "--config", "vite.config.docker.ts", "--host"]

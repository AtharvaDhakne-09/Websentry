FROM node:24-alpine

RUN apk add --no-cache git bash

WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev

COPY . .

RUN git config --global user.email "sandbox@secureloop.local" && \
    git config --global user.name "SecureLoop Sandbox"

EXPOSE 8081

CMD ["node", "server.js"]

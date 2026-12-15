FROM php:8.2-cli-alpine

RUN apk add --no-cache sqlite sqlite-dev git bash

WORKDIR /app
COPY . /app

# Initialize git snapshot baseline inside container if needed
RUN git config --global user.email "sandbox@secureloop.local" && \
    git config --global user.name "SecureLoop Sandbox"

EXPOSE 8080

CMD ["php", "-d", "opcache.enable=0", "-S", "0.0.0.0:8080", "-t", "/app/public"]

FROM node:22-alpine

WORKDIR /srv/target

RUN addgroup -S target && adduser -S -G target target && \
    mkdir -p /var/evidence && \
    chown -R target:target /srv/target /var/evidence

# Minimal isolated target service exposing only intentional training endpoints
COPY target-server.mjs /srv/target/target-server.mjs

USER target
EXPOSE 8080

CMD ["node", "/srv/target/target-server.mjs"]

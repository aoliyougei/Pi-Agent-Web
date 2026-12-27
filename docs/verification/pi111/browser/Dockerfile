FROM node:22-alpine
RUN apk add --no-cache chromium | awk 'NR % 15 == 0 { print; fflush() }' && chromium --version
RUN npm install --prefix /tmp/web-browser --ignore-scripts --no-fund --no-audit playwright@1.55.0
USER node
WORKDIR /tmp
CMD ["sleep", "7200"]

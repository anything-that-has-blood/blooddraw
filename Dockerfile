# Builds the page and its server, and leaves only those two.
FROM debian:trixie-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl clang lld git libc6-dev perl && rm -rf /var/lib/apt/lists/*
# The install script, and the archive that it downloads, must match these checksums.
RUN set -eu; \
    case "$(dpkg --print-architecture)" in \
      amd64) sum=6722f48ec0407017595c0539682077132385607710f1657e3766884a6483365b ;; \
      arm64) sum=657610f36a2c0b04148a651f2f1308f58ef304e11f2991a4b7e0ad2207db1bce ;; \
    esac; \
    curl -fsSL -o /tmp/install.sh https://github.com/anomalyco/blood/raw/v0.0.28/tools/install/install.sh; \
    echo "29e42b571c5a519500dd65a94a285d20ade25f9a953f78c935f139309b526251  /tmp/install.sh" | sha256sum -c -; \
    sh /tmp/install.sh --version 0.0.28; \
    test "$(cat /root/.blood/toolchains/v0.0.28/.archive-sha256)" = "$sum"
ENV PATH="/root/.blood/bin:$PATH"
WORKDIR /src
COPY . .
RUN blood pkg fetch && ./build.sh && blood build server.main --release -o /server

FROM debian:trixie-slim
RUN useradd --system app && mkdir /data
WORKDIR /app
COPY --from=build /server ./
COPY --from=build /src/site ./site
EXPOSE 8080
# A new disk belongs to root. The server gets its folder, and then runs without any rights beyond that. Its stack has
# room for a whole drawing.
CMD ["sh", "-c", "chown app /data && ulimit -s 65520 && exec setpriv --reuid=app --regid=app --clear-groups --bounding-set=-all --no-new-privs ./server 0.0.0.0 8080 /data"]

# Builds the page and its server, and leaves only those two.
FROM debian:trixie-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl clang lld git libc6-dev perl && rm -rf /var/lib/apt/lists/*
# The install script, and the archive that it downloads, must match these checksums.
RUN set -eu; \
    case "$(dpkg --print-architecture)" in \
      amd64) sum=0c5e90877eda2a174500dbe02f37b35b0c5e771a7e60919b3eb42cb517fd7e84 ;; \
      arm64) sum=68a0dd09f4386ee8a39c4120857e015fc94afa1830ca98341bb7a0fb294b2249 ;; \
    esac; \
    curl -fsSL -o /tmp/install.sh https://github.com/anomalyco/blood/raw/v0.0.25/tools/install/install.sh; \
    echo "274a4dcb8b763c0f565110f77aa764f26b1d46dd071cbed569ecf195ede8adb3  /tmp/install.sh" | sha256sum -c -; \
    sh /tmp/install.sh --version 0.0.25; \
    test "$(cat /root/.blood/toolchains/v0.0.25/.archive-sha256)" = "$sum"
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

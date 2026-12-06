FROM kalilinux/kali-rolling:latest

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
    bash \
    coreutils \
    grep \
    findutils \
    file \
    less \
    nano \
    iproute2 \
    iputils-ping \
    netcat-openbsd \
    dnsutils \
    whois \
    nmap \
    curl \
    whatweb \
    gobuster \
    exiftool \
    binutils \
    ca-certificates \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# Create unprivileged player account with strict workspace confinement
RUN useradd -m -s /bin/bash -u 10001 student && \
    mkdir -p /home/student/Desktop/Investigation/Case_001 \
             /home/student/Desktop/Investigation/Evidence \
             /home/student/Desktop/Investigation/Reports \
             /home/student/Desktop/Investigation/Notes \
             /home/student/Desktop/Investigation/Recovered_Files && \
    chown -R student:student /home/student

COPY --chown=student:student seed/ /home/student/Desktop/Investigation/

USER student
WORKDIR /home/student/Desktop/Investigation

CMD ["/bin/bash", "-l"]

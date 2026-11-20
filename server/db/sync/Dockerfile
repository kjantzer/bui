FROM mysql:8.0 as base

# `pv` (Pipe Viewer, from EPEL) and nodejs for the sync script
RUN microdnf install -y oracle-epel-release-el9 \
    && microdnf install -y pv nodejs npm \
    && microdnf clean all

WORKDIR /home

RUN npm install chalk@4.1.2

# add sync script
ADD sync /home/sync


# The database image
FROM base
# NOTE: sync script must be created
ADD sync.js /home/sync.js

# SPDX-License-Identifier: GPL-2.0-only
# The 2015 Aruuz engine classes, unchanged, compiled with Mono into a console
# program (ADR-010). Sources are fetched at the pinned commit and checked by
# hash; nothing from Aruuz is committed to this repository.
FROM busybox:1.37@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec AS mysqldata
# MySql.Data 6.6.5, the version the original site referenced.
ADD --checksum=sha256:f7952d4a23df07d91a2a677d0435e607753dc22c5c2fc287fe4b189c175b0d23 \
    https://www.nuget.org/api/v2/package/MySql.Data/6.6.5 /tmp/mysqldata.nupkg
RUN cd /tmp && unzip -q mysqldata.nupkg lib/net40/MySql.Data.dll

FROM mono:6.12@sha256:34d816779b1248b5cfd095770b64ecbaf1798e2aca693a91c11a018dce9c7ad5
WORKDIR /oracle
COPY --from=mysqldata /tmp/lib/net40/MySql.Data.dll ./
ARG BASE=https://raw.githubusercontent.com/sayedzeeshan/Aruuz/058fcd6/Aruuz.Website/Models
ADD --checksum=sha256:43aad25199f16525dcdcca58ac2e00be4f504284681d4e2e1f7398e59c9e2339 ${BASE}/Scansion.cs legacy/
ADD --checksum=sha256:b1732b5ae54f99d2e6b1a70d74f925146a9e9e43d468cbba59f48a8f1fc519b0 ${BASE}/codeTree.cs legacy/
ADD --checksum=sha256:c7114eb8fe2425d0b2b20829147a3411c96628ac8a95ac5ca88841608ebf612e ${BASE}/patternTree.cs legacy/
ADD --checksum=sha256:3efe19f146f3b41998e5313a22836390742cd4e88c151897c1bf0e92c748725a ${BASE}/Meters.cs legacy/
ADD --checksum=sha256:1e74d5a3ba9b99ab9e81f8627c3175c4c59b3ce6a6f337251cc6fe4c2d2da4c0 ${BASE}/HelperClasses.cs legacy/
ADD --checksum=sha256:48df23131df46543c3c77156a64118572935581bfd92c96b2ace299cc08fe9b4 ${BASE}/StateMachine.cs legacy/
COPY Shim.cs Driver.cs ./
RUN mcs -nologo -langversion:6 -out:oracle.exe \
      -r:System.Web.dll -r:System.Data.dll -r:System.ComponentModel.DataAnnotations.dll -r:MySql.Data.dll \
      legacy/*.cs Shim.cs Driver.cs
ENTRYPOINT ["mono", "oracle.exe"]

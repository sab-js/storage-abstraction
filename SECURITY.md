# Security policy

## Supported versions

This policy applies to all `@sab-js/*` packages published from this repository. Security fixes are released for the latest 3.x version of each package only.

| Version       | Supported                               |
| ------------- | --------------------------------------- |
| latest 3.x    | yes                                     |
| older 3.x     | no, please update to the latest version |
| 2.x and older | no                                      |

## Reporting a vulnerability

Please don't open a public issue or pull request for a security problem. Use GitHub's private reporting instead: [report a vulnerability](https://github.com/sab-js/storage-abstraction/security/advisories/new). Only the maintainers can see your report.

Please include:

- the package and version, and the storage provider you use
- what an attacker could do
- the steps or a small code example to reproduce the problem

Remove access keys, connection strings and other credentials from your report.

We will discuss the report with you in the private advisory. Once a fix is released we publish the advisory, and credit you if you like.

## Vulnerabilities in dependencies

The adapters use the client libraries of the storage providers. Please report a vulnerability in such a library to its own maintainers. If it can be exploited through this package, or if one of our packages prevents you from installing the fixed version, let us know as well.

# CloudZIP architecture and AWS setup

This guide documents the deployed flow at a service level. It intentionally omits account IDs, personal email addresses, live endpoints, bucket names, and other deployment-specific values. Replace the placeholders with your own values during setup.

## Request and processing flow

1. The browser requests a presigned S3 `PUT` URL from an upload-URL API, passing the image filename and content type.
2. The browser uploads the original image to the private input bucket under `raw/`.
3. An S3 object-created event for `raw/` invokes the compression Lambda.
4. The Lambda uses Pillow to resize and encode the image, then writes the result to a separate private output bucket under `compressed/`. Separate buckets or non-overlapping prefixes prevent the output from retriggering the input event.
5. The Lambda stores job metadata in DynamoDB and asks SES to email a time-limited presigned download URL.

The frontend repository currently implements the browser upload step. The Lambda handlers and infrastructure definitions are maintained in the AWS deployment and are not included here.

## AWS resources

| Resource | Purpose | Setup notes |
| --- | --- | --- |
| Upload-URL API | Creates presigned upload URLs | Validate requests, constrain object keys and content types, and use short expirations. |
| Private input S3 bucket | Stores original uploads | Use a `raw/` prefix; allow only required upload and Lambda access. |
| Private output S3 bucket | Stores compressed images | Use a `compressed/` prefix; do not attach the input event trigger to this bucket. |
| Compression Lambda | Processes S3 object-created events | Python 3.12 with a compatible Pillow package/layer; configure memory and timeout for expected image sizes. |
| DynamoDB table | Tracks compression job status and metadata | Use a stable unique image/job identifier as the partition key and on-demand capacity for low or variable traffic. |
| Amazon SES | Sends completion notifications | Verify sender identities; SES sandbox also requires recipients to be verified. |
| CloudWatch Logs | Supports diagnosis and operations | Configure retention and avoid logging presigned URLs, personal data, or credentials. |

## Compression function settings

The deployed function uses environment variables for the output bucket and prefix, image quality, maximum image dimension, metadata table, and SES sender/recipient. Configure equivalent values without checking environment-specific identifiers into Git:

| Setting | Description |
| --- | --- |
| `OUTPUT_BUCKET` | Destination bucket for compressed images |
| `OUTPUT_PREFIX` | Destination key prefix, such as `compressed/` |
| `QUALITY` | JPEG quality setting |
| `MAX_SIDE` | Maximum length of the resized image's longest side |
| `TABLE_NAME` | DynamoDB table used for job metadata |
| `SES_SENDER` / `SES_RECIPIENT` | Verified email identities for notifications |
| `DOWNLOAD_EXPIRES_SECONDS` | Lifetime of the generated download URL |

Grant the compression Lambda only the S3 read/write actions and object prefixes it needs, the required DynamoDB item operations on its table, and the SES send actions required for its configured identities. The upload-URL function should have only the permissions needed to create presigned uploads for the input prefix.

## CORS and local development

Configure the input bucket CORS policy to allow `PUT` from the exact frontend origin being used, and allow only the headers required by the upload request. Avoid wildcard origins for a deployed public site. Configure the upload-URL API's CORS policy for that same origin and the required `POST` request.

For local development, serve `frontend/` over HTTP and use that exact local origin in the AWS CORS settings. Set the API URL in the ignored local file `frontend/config.js`; see `frontend/config.example.js`.

## Operational cautions

- File names and client-provided content types are untrusted. Validate actual file content, supported formats, dimensions, and maximum upload size in the backend.
- S3 event notifications can be delivered more than once. Make processing idempotent or safely handle duplicate events.
- Keep input/output buckets private; deliver downloads only through short-lived presigned URLs.
- SES sandbox restrictions and deliverability depend on the AWS account and region.
- Monitor Lambda failures, throttling, storage growth, and email outcomes in CloudWatch and the relevant AWS service dashboards.

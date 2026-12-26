# CloudZIP

CloudZIP is an AWS-backed image compression project. Users select or drop an image in the web app; the app requests a presigned S3 upload URL, and AWS processes the uploaded image and emails a temporary download link.

## How it works

```text
Browser
  └─ requests a presigned upload URL ─> Upload URL Lambda
  └─ uploads the original image ──────> S3 input bucket (raw/)
                                           └─ S3 event ─> Compression Lambda
                                                             ├─ writes compressed image to S3 output bucket
                                                             ├─ records job metadata in DynamoDB
                                                             └─ sends a download link with Amazon SES
```

See [the architecture and AWS setup notes](docs/architecture.md) for the backend flow and deployment configuration.

## Repository layout

```text
frontend/
  index.html            Browser upload page
  styles.css            Page styles
  app.js                Upload flow
  config.example.js     Local API endpoint template
docs/
  architecture.md       Architecture, AWS resources, and setup notes
```

The AWS Lambda source and infrastructure templates are not included yet; the backend is deployed in AWS. Do not treat the console screenshots or project diary as deployable source code.

## Run the frontend

1. Copy `frontend/config.example.js` to `frontend/config.js`.
2. Set `presignApiUrl` in `frontend/config.js` to the URL of your upload-URL API.
3. Serve the `frontend/` directory from a local web server. For example:

   ```sh
   cd frontend
   python3 -m http.server 5500
   ```

4. Open `http://127.0.0.1:5500` and select or drop an image.

The API must accept a JSON `POST` body with `filename` and `contentType`, and return JSON containing an `uploadUrl`. Configure API and S3 CORS to allow requests from your frontend origin. The upload endpoint should validate file types and sizes and should only issue short-lived, write-only upload URLs.

## AWS backend configuration

The deployed flow uses Amazon S3, AWS Lambda, DynamoDB, and Amazon SES. The compression function uses Python 3.12 and Pillow. Configure resource names and settings in Lambda environment variables rather than hardcoding account-specific values. The compression function needs access only to the input prefix, output prefix, its metadata table, and the SES identities it uses.

SES sandbox accounts can send only to verified identities. Presigned download links are temporary; configure their lifetime to match your security requirements.

## Security and privacy

- Never commit AWS credentials, account-specific ARNs, personal email addresses, live function URLs, or production bucket names.
- Keep `frontend/config.js` local; it is ignored by Git. A public browser endpoint is not a secret, so protect it with server-side validation, rate limits, and least-privilege IAM.
- Keep S3 buckets private and use narrowly scoped IAM policies and short-lived presigned URLs.

## License

No license has been added. All rights remain with the copyright holder unless a license is provided.

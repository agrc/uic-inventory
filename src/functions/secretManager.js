import { SecretManagerServiceClient } from "@google-cloud/secret-manager";

const client = new SecretManagerServiceClient();
const secretValues = new Map();

export const getSecret = async (secretId) => {
  const projectId = process.env.SECRET_PROJECT_ID ?? (await client.getProjectId());
  if (!projectId) {
    throw new Error("Could not determine the Google Cloud project for Secret Manager.");
  }

  const versionName = `projects/${projectId}/secrets/${secretId}/versions/latest`;
  let secretValue = secretValues.get(versionName);

  if (!secretValue) {
    secretValue = client
      .accessSecretVersion({ name: versionName })
      .then(([version]) => {
        const value = version.payload?.data?.toString("utf8");
        if (!value) {
          throw new Error(`Secret ${secretId} in project ${projectId} is empty.`);
        }

        return value;
      })
      .catch((error) => {
        secretValues.delete(versionName);
        throw error;
      });
    secretValues.set(versionName, secretValue);
  }

  return secretValue;
};

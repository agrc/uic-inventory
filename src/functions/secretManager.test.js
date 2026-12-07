import { beforeEach, expect, test, vi } from "vitest";

const { accessSecretVersion, getProjectId } = vi.hoisted(() => ({
  accessSecretVersion: vi.fn(),
  getProjectId: vi.fn(),
}));

vi.mock("@google-cloud/secret-manager", () => ({
  SecretManagerServiceClient: class {
    accessSecretVersion = accessSecretVersion;
    getProjectId = getProjectId;
  },
}));

import { getSecret } from "./secretManager.js";

beforeEach(() => {
  accessSecretVersion.mockReset();
  getProjectId.mockReset();
  process.env.SECRET_PROJECT_ID = "ut-dts-agrc-uic-inventory-dev";
});

test("reads and caches a secret version from the configured project", async () => {
  accessSecretVersion.mockResolvedValue([{ payload: { data: Buffer.from("map-access-key") } }]);

  await expect(getSecret("WIDE_OPEN_QUAD_WORD")).resolves.toBe("map-access-key");
  await expect(getSecret("WIDE_OPEN_QUAD_WORD")).resolves.toBe("map-access-key");

  expect(accessSecretVersion).toHaveBeenCalledOnce();
  expect(accessSecretVersion).toHaveBeenCalledWith({
    name: "projects/ut-dts-agrc-uic-inventory-dev/secrets/WIDE_OPEN_QUAD_WORD/versions/latest",
  });
});

test("reports an empty secret instead of returning an invalid value", async () => {
  accessSecretVersion.mockResolvedValue([{ payload: { data: Buffer.alloc(0) } }]);

  await expect(getSecret("EMPTY_SECRET")).rejects.toThrow(
    "Secret EMPTY_SECRET in project ut-dts-agrc-uic-inventory-dev is empty.",
  );
});

test("uses the client project when no local project override is set", async () => {
  delete process.env.SECRET_PROJECT_ID;
  getProjectId.mockResolvedValue("deployed-project");
  accessSecretVersion.mockResolvedValue([{ payload: { data: Buffer.from("map-access-key") } }]);

  await expect(getSecret("DEPLOYED_SECRET")).resolves.toBe("map-access-key");

  expect(accessSecretVersion).toHaveBeenCalledWith({
    name: "projects/deployed-project/secrets/DEPLOYED_SECRET/versions/latest",
  });
});

test("retries after a Secret Manager request fails", async () => {
  accessSecretVersion
    .mockRejectedValueOnce(new Error("Secret Manager unavailable"))
    .mockResolvedValueOnce([{ payload: { data: Buffer.from("map-access-key") } }]);

  await expect(getSecret("RETRY_SECRET")).rejects.toThrow("Secret Manager unavailable");
  await expect(getSecret("RETRY_SECRET")).resolves.toBe("map-access-key");

  expect(accessSecretVersion).toHaveBeenCalledTimes(2);
});

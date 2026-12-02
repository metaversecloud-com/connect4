// Request fields that help debugging without identifying a player. Never log the full body or query:
// they carry displayName, username, profileId and the interactiveNonce credential.
const LOGGED_REQUEST_FIELDS = ["urlSlug", "assetId", "sceneDropId", "uniqueName"];

const pickLoggedFields = (source: any) => {
  if (!source || typeof source !== "object") return undefined;
  const picked = Object.fromEntries(
    LOGGED_REQUEST_FIELDS.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]),
  );
  return Object.keys(picked).length ? picked : undefined;
};

// SDK and Axios errors carry the whole response (sometimes a CloudFront HTML page) and a long stack:
// keep the status, the SDK method, the message and, for code errors, where it was thrown.
const describeError = (error: any) => ({
  status: error?.status ?? error?.response?.status,
  sdkMethod: error?.sdkMethod,
  message: error?.message ?? String(error),
  at: error instanceof Error ? error.stack?.split("\n")[1]?.trim() : undefined,
});

export const errorHandler = ({
  error,
  functionName,
  message,
  req,
  res,
}: {
  error: any;
  functionName: string;
  message: string;
  req?: any;
  res?: any;
}) => {
  try {
    if (typeof error === "string") {
      // Controllers throw plain strings on purpose for game rules ("Reset in progress.", "You must be either a
      // player or admin..."). That's an expected outcome, not a failure: one info line without the word "error".
      console.info(JSON.stringify({ level: "info", event: "rejected", functionName, reason: error }));
    } else {
      console.error(
        JSON.stringify({
          errorContext: { message, functionName },
          requestContext: {
            requestId: req?.id,
            ...pickLoggedFields(req?.query),
            ...pickLoggedFields(req?.body),
          },
          error: describeError(error),
        }),
      );
    }

    if (res && !res.headersSent) return res.status(error.status || 500).send({ error, message, success: false });
    return { error };
  } catch (e) {
    console.error("❌ Error printing the logs", e);
    if (res && !res.headersSent) return res.status(500).send({ error: e, message, success: false });
    return { error: e };
  }
};

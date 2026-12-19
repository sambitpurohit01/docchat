// Every error response from the API has the shape { error: "message" }
// (see server/src/middleware/errorHandler.js). This pulls that out,
// with sensible fallbacks for network failures.

export function getErrorMessage(err) {
  if (err.response?.data?.error) return err.response.data.error;
  if (err.request) return "Could not reach the server. Please try again.";
  return err.message || "Something went wrong.";
}

import { isRouteErrorResponse, useRouteError } from "react-router-dom";

export default function ErrorPage() {
  const error = useRouteError();
  const errorMessage = isRouteErrorResponse(error)
    ? error.statusText || String(error.data ?? "Unknown error")
    : error instanceof Error
      ? error.message
      : "Unknown error";
  console.error(error);

  return (
    <div id="error-page">
      <h1>Oops!</h1>
      <p>Sorry, an unexpected error has occurred.</p>
      <p>
        <i>{errorMessage}</i>
      </p>
    </div>
  );
}
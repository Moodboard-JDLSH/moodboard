export async function apiRequest(path, options = {}) {
  const { headers, body, ...rest } = options;
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const init = {
    credentials: "include",
    headers: {
      ...(body !== undefined && !isFormData
        ? { "Content-Type": "application/json" }
        : {}),
      ...headers,
    },
    ...(body !== undefined
      ? {
          body: isFormData || typeof body === "string" ? body : JSON.stringify(body),
        }
      : {}),
    ...rest,
  };

  const response = await fetch(path, init);
  let data = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const error = new Error(data?.error || "Request failed");
    error.status = response.status;
    error.details = data?.details || null;
    throw error;
  }

  return data;
}

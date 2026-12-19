export default function errorMiddleware(err, req, res, next) {
  if (err.code === "P2002") {
    return res.status(409).json({ message: "Resource already exists" });
  }

  const statusCode = err.statusCode || 500;
  const message = statusCode === 500 ? "Internal server error" : err.message;

  if (statusCode === 500) {
    console.error(err);
  }

  return res.status(statusCode).json({ message });
}

import AppError from "./appError.js";

export default function parseId(value, label = "ID") {
  const id = Number(value);

  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(`Invalid ${label}`, 400);
  }

  return id;
}

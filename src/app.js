import express from "express";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";
import groupRoutes from "./routes/group.routes.js";
import personalExpenseRoutes from "./routes/personalExpense.routes.js";
import mutualFundRoutes from "./routes/mutualFund.routes.js";
import assistantRoutes from "./routes/assistant.routes.js";
import errorMiddleware from "./middlewares/error.middleware.js";

const app = express();

app.use(express.json());
app.use(cookieParser());

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/personal-expenses", personalExpenseRoutes);
app.use("/api/mutual-funds", mutualFundRoutes);
app.use("/api/assistant", assistantRoutes);

app.use(errorMiddleware);

export default app;

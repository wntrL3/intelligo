import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/_index.tsx"),
  route("login", "routes/login.tsx"),
  route("signup", "routes/signup.tsx"),
  route("topic/:topicId", "routes/topic.tsx"),
  route("topic/:topicId/:subchapterId", "routes/subchapter.tsx"),
  route("topic/:topicId/:subchapterId/test", "routes/test.tsx"),
  route("logout", "routes/logout.tsx"),
  route("settings", "routes/settings.tsx"),
] satisfies RouteConfig;

import { Login } from "../pages/login/Login.jsx";

export const LOGIN_PATH = "/login";

// Pages for signed-out users. To add one, add a line here.
export const authRoutes = [{ path: LOGIN_PATH, Page: Login }];

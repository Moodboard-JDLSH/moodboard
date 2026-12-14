import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";
import "bootstrap/dist/css/bootstrap.min.css";
import "./shared/theme.css";
import { AuthProvider } from "./shared/AuthContext";
import Layout from "./shared/Layout";
import ProtectedRoute from "./shared/ProtectedRoute";
import Landing from "./pages/Landing";
import NotFoundPage from "./pages/NotFoundPage";
import ErrorPage from "./pages/ErrorPage";
import { LoginPage, ProfilePage, SignupPage } from "./modules/auth";
import Editor, { BoardListPage } from "./modules/editor";
import Collab, { SharePage } from "./modules/collab";
import Explore from "./modules/explore";
import Smart from "./modules/smart";

createRoot(document.getElementById("root")).render(
  <ErrorPage>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/register" element={<Navigate to="/signup" replace />} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/share/:token" element={<SharePage />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/boards" element={<BoardListPage />} />
              <Route path="/editor" element={<Editor />} />
              <Route path="/editor/:boardId" element={<Editor />} />
              <Route path="/team" element={<Collab />} />
              <Route path="/team/:boardId" element={<Collab />} />
              <Route path="/generate" element={<Smart />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </ErrorPage>,
);

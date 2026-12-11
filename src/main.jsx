import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import "bootstrap/dist/css/bootstrap.min.css";
import "./shared/theme.css";
import Layout from "./shared/Layout";
import Landing from "./pages/Landing";
import Auth from "./modules/auth";
import Editor from "./modules/editor";
import Collab from "./modules/collab";
import Explore from "./modules/explore";
import Smart from "./modules/smart";

createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Auth />} />
        <Route path="/editor" element={<Editor />} />
        <Route path="/team" element={<Collab />} />
        <Route path="/explore" element={<Explore />} />
        <Route path="/generate" element={<Smart />} />
      </Route>
    </Routes>
  </BrowserRouter>,
);

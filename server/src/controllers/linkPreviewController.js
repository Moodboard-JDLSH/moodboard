import { fetchLinkPreview } from "../services/linkPreviewService.js";

export async function previewLink(req, res) {
  const preview = await fetchLinkPreview(req.validated.body.url);
  res.status(200).json({ preview });
}

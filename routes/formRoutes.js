import express from "express";
import Form from "../models/Form.js";
import Response from "../models/Response.js";

const router = express.Router();

// --- Stats routes ---
router.get("/stats", async (req, res) => {
  try {
    const totalForms = await Form.countDocuments();
    const totalResponses = await Response.countDocuments();
    res.json({ totalForms, totalResponses });
  } catch (err) {
    console.error("Error fetching stats:", err);
    res.status(500).json({ error: err.message });
  }
});

router.get("/recent-activity", async (req, res) => {
  try {
    const latestForms = await Form.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .select("title createdAt");

    const latestResponses = await Response.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .populate({ path: "formId", select: "title" })
      .select("formId createdAt");

    res.json({ latestForms, latestResponses });
  } catch (err) {
    console.error("Error fetching recent activity:", err);
    res.status(500).json({ error: err.message });
  }
});

router.get("/all", async (req, res) => {
  try {
    const forms = await Form.find().select("title");
    res.json(forms);
  } catch (err) {
    console.error("Error fetching all forms:", err);
    res.status(500).json({ error: err.message });
  }
});

// --- Marks route ---
router.get("/marks/:formId", async (req, res) => {
  try {
    const formId = req.params.formId;

    const form = await Form.findById(formId);
    if (!form) return res.status(404).json({ error: "Form not found" });

    const latestResponse = await Response.findOne({ formId })
      .sort({ createdAt: -1 })
      .lean();

    if (!latestResponse) {
      return res.status(404).json({ error: "No responses found for this form" });
    }

    const questionScores = [];

    for (const question of form.questions) {
      const qidStr = question._id.toString();
      const userAnswerObj = latestResponse.responses.find(
        (r) => r.questionId.toString() === qidStr
      );

      let marksObtained = 0;

      if (question.type === "cloze") {
        if (userAnswerObj && userAnswerObj.answer) {
          if (Array.isArray(userAnswerObj.answer)) {
            const allAnswered = userAnswerObj.answer.every(
              (ans) => ans && ans.trim() !== ""
            );
            if (allAnswered) marksObtained = 1;
          } else if (
            typeof userAnswerObj.answer === "string" &&
            userAnswerObj.answer.trim() !== ""
          ) {
            marksObtained = 1;
          }
        }
      } else if (question.type === "categorize") {
        if (
          userAnswerObj &&
          userAnswerObj.answer &&
          Object.keys(userAnswerObj.answer).length > 0
        ) {
          marksObtained = 2;
        }
      } else if (question.type === "comprehension") {
        // Here we USE the score saved on userAnswerObj, default 0 if not present
        const maxScore = question.subQuestions
          ? question.subQuestions.length
          : 1;
        const maxMarks = 3; // total marks allotted per comprehension question

        if (userAnswerObj && typeof userAnswerObj.score === "number" && maxScore > 0) {
          marksObtained = (userAnswerObj.score / maxScore) * maxMarks;
        } else {
          marksObtained = 0;
        }
      }

      questionScores.push({
        questionId: qidStr,
        type: question.type,
        marksObtained: Number(marksObtained.toFixed(2)),
      });
    }

    res.json({ formId, questionScores });
  } catch (err) {
    console.error("Error calculating marks:", err);
    res.status(500).json({ error: err.message });
  }
});

// --- Create form ---
router.post("/", async (req, res) => {
  try {
    const form = new Form(req.body);
    await form.save();
    res.status(201).json(form);
  } catch (err) {
    console.error("Error saving form:", err);
    res.status(500).json({ error: err.message });
  }
});

// --- Get form by id ---
router.get("/:id", async (req, res) => {
  try {
    const form = await Form.findById(req.params.id);
    if (!form) return res.status(404).json({ error: "Form not found" });
    res.json(form);
  } catch (err) {
    console.error("Error fetching form:", err);
    res.status(500).json({ error: err.message });
  }
});

// --- Submit response ---
router.post("/:id/response", async (req, res) => {
  try {
    const formId = req.params.id;

    // Check if response already exists for this form
    const existingResponse = await Response.findOne({ formId });
    if (existingResponse) {
      return res.status(400).json({ message: "Form already submitted" });
    }

    const form = await Form.findById(formId);
    if (!form) return res.status(404).json({ error: "Form not found" });

    const responsesWithScore = req.body.responses.map((resp) => {
      const q = form.questions.find(
        (fq) => fq._id.toString() === resp.questionId
      );

      let score = null;

      if (q && q.type === "comprehension") {
        score = 0;

        // Defensive fix: Ensure resp.answer is an array
        const userAnswers = Array.isArray(resp.answer) ? resp.answer : [];

        (q.subQuestions || []).forEach((subQ, subIdx) => {
          const userAnswer = userAnswers[subIdx] || "";
          const correctAnswer = subQ.answer || "";

          if (
            typeof userAnswer === "string" &&
            typeof correctAnswer === "string" &&
            userAnswer.trim().toLowerCase() === correctAnswer.trim().toLowerCase()
          ) {
            score++;
          }
        });
      }

      return { ...resp, score };
    });

    const responseDoc = new Response({
      formId,
      responses: responsesWithScore,
    });

    await responseDoc.save();
    res.status(201).json({ message: "Response saved", response: responseDoc });
  } catch (err) {
    console.error("Error saving response:", err);
    res.status(400).json({ message: err.message, details: err.errors });
  }
});

// --- Get latest response for a form ---
router.get("/:id/response", async (req, res) => {
  try {
    const latestResponse = await Response.findOne({ formId: req.params.id })
      .sort({ createdAt: -1 })
      .lean();

    if (!latestResponse) {
      return res.json({ responses: [] });
    }

    res.json(latestResponse);
  } catch (err) {
    console.error("Error fetching response:", err);
    res.status(500).json({ error: err.message });
  }
});

// --- Check if response submitted ---
router.get("/:id/has-response", async (req, res) => {
  try {
    const hasResponse = await Response.exists({
      formId: req.params.id,
    });

    res.json({ hasSubmitted: !!hasResponse });
  } catch (err) {
    console.error("Error checking response status:", err);
    res.status(500).json({ error: err.message });
  }
});

export default router;

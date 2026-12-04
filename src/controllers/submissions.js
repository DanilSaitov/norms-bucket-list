const prisma = require('../config/database');

async function getMyTraditionSubmission(req, res) {
  const latestSubmission = await prisma.tradition_Submissions.findFirst({
    where: { user_id: req.userId, tradition_id: req.params.traditionId },
    orderBy: { submitted_at: 'desc' },
    select: {
      submission_id: true,
      status: true,
      approved: true,
      submitted_at: true,
      admin_comment: true,
      text_submission: true,
      image_submission: true,
    },
  });

  return res.json({ submission: latestSubmission || null });
}

async function createTraditionSubmission(req, res) {
  const traditionId = req.params.traditionId;
  const textSubmission = typeof req.body.text_submission === 'string'
    ? req.body.text_submission.trim()
    : '';

  if (!req.file) {
    return res.status(400).json({ error: 'Image submission is required' });
  }

  if (!textSubmission) {
    return res.status(400).json({ error: 'Text submission is required' });
  }

  const tradition = await prisma.traditions.findUnique({
    where: { tradition_id: traditionId },
    select: { tradition_id: true, is_active: true },
  });

  if (!tradition || !tradition.is_active) {
    return res.status(404).json({ error: 'Tradition not found' });
  }

  const latestSubmission = await prisma.tradition_Submissions.findFirst({
    where: { user_id: req.userId, tradition_id: traditionId },
    orderBy: { submitted_at: 'desc' },
    select: { status: true },
  });

  if (latestSubmission && latestSubmission.status !== 'denied') {
    return res.status(409).json({
      error: 'You can only submit again after your previous submission is denied.',
    });
  }

  const createdSubmission = await prisma.tradition_Submissions.create({
    data: {
      user_id: req.userId,
      tradition_id: traditionId,
      image_submission: `/uploads/submissions/${req.file.filename}`,
      text_submission: textSubmission,
      status: 'pending',
      approved: null,
    },
    select: {
      submission_id: true,
      status: true,
      approved: true,
      submitted_at: true,
      admin_comment: true,
      text_submission: true,
      image_submission: true,
    },
  });

  return res.status(201).json({ submission: createdSubmission });
}

async function getMyPendingSubmissions(req, res) {
  const submissions = await prisma.tradition_Submissions.findMany({
    where: { user_id: req.userId, status: 'pending' },
    include: {
      tradition: {
        select: {
          tradition_id: true,
          title: true,
          description: true,
          image: true,
          category: true,
          tags: { select: { tag: true } },
        },
      },
    },
    orderBy: { submitted_at: 'desc' },
  });

  return res.json({ submissions });
}

async function getMyCompletedSubmissions(req, res) {
  const submissions = await prisma.tradition_Submissions.findMany({
    where: { user_id: req.userId, status: 'approved' },
    include: {
      tradition: { select: { tradition_id: true, title: true, description: true, image: true, category: true } },
    },
    orderBy: { submitted_at: 'desc' },
  });

  return res.json({ submissions });
}

async function getMySubmissions(req, res) {
  const submissions = await prisma.tradition_Submissions.findMany({
    where: { user_id: req.userId, image_submission: { not: null } },
    select: {
      submission_id: true,
      status: true,
      approved: true,
      submitted_at: true,
      image_submission: true,
      tradition: { select: { tradition_id: true, title: true } },
    },
    orderBy: { submitted_at: 'desc' },
  });

  return res.json({ submissions });
}

async function getTraditionsAwaitingReview(req, res) {
  const traditions = await prisma.traditions.findMany({
    where: { submissions: { some: { status: 'pending' } } },
    select: {
      tradition_id: true,
      title: true,
      description: true,
      image: true,
      category: true,
      created_at: true,
      submissions: {
        where: { status: 'pending' },
        select: { submission_id: true },
      },
    },
    orderBy: { created_at: 'desc' },
  });

  return res.json({
    traditions: traditions.map((tradition) => ({
      ...tradition,
      pending_submission_count: tradition.submissions.length,
    })),
  });
}

async function getTraditionPendingSubmissions(req, res) {
  const submissions = await prisma.tradition_Submissions.findMany({
    where: { tradition_id: req.params.traditionId, status: 'pending' },
    include: {
      user: {
        select: {
          user_id: true,
          username: true,
          first_name: true,
          last_name: true,
          profile_image_url: true,
          graduation_year: true,
        },
      },
      tradition: { select: { tradition_id: true, title: true, description: true, image: true, category: true } },
    },
    orderBy: { submitted_at: 'asc' },
  });

  return res.json({ submissions });
}

async function reviewTraditionSubmission(req, res) {
  const submissionId = req.params.submissionId;
  const { action, admin_comment } = req.body;

  if (!['approve', 'deny'].includes(action)) {
    return res.status(400).json({ error: 'Action must be "approve" or "deny"' });
  }

  const submission = await prisma.tradition_Submissions.findUnique({
    where: { submission_id: submissionId },
    include: {
      user: {
        select: {
          user_id: true,
          username: true,
          first_name: true,
          last_name: true,
          graduation_year: true,
          profile_image_url: true,
        },
      },
      tradition: { select: { tradition_id: true, title: true } },
    },
  });

  if (!submission) {
    return res.status(404).json({ error: 'Submission not found' });
  }

  if (submission.status !== 'pending') {
    return res.status(400).json({ error: 'Submission has already been reviewed' });
  }

  const updatedSubmission = await prisma.tradition_Submissions.update({
    where: { submission_id: submissionId },
    data: {
      status: action === 'approve' ? 'approved' : 'denied',
      approved: action === 'approve',
      admin_comment: admin_comment ? String(admin_comment).trim() : null,
    },
    include: {
      user: {
        select: {
          user_id: true,
          username: true,
          first_name: true,
          last_name: true,
          graduation_year: true,
          profile_image_url: true,
        },
      },
      tradition: { select: { tradition_id: true, title: true, description: true, image: true, category: true } },
    },
  });

  return res.json({ submission: updatedSubmission });
}

module.exports = {
  getMyTraditionSubmission,
  createTraditionSubmission,
  getMyPendingSubmissions,
  getMyCompletedSubmissions,
  getMySubmissions,
  getTraditionsAwaitingReview,
  getTraditionPendingSubmissions,
  reviewTraditionSubmission,
};

import { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { Button, Input } from "../../ui";
import {
  createExam,
  listAdminExams,
  publishExamUpdate,
  updateExam,
} from "../../../services/admin/examAdminService";
import { getExamById } from "../../../services/exams/examService";
import {
  EDUCATION_LEVELS,
  EXAM_BOARDS,
  EXAM_CATEGORIES,
  EXAM_LEVELS,
  EXAM_STATUSES,
  EXAM_UPDATE_TYPES,
  STATUS_LABELS,
  UPDATE_TYPE_LABELS,
} from "../../../utils/examConstants";

const emptyExam = {
  examName: "",
  shortTitle: "",
  board: "SSC",
  categories: [],
  level: "Central",
  state: "",
  status: "upcoming",
  educationRequired: "Graduate",
  detailedDescription_md: "",
  eligibilityDescription_md: "",
  dates: {
    notificationDate: "",
    applyStart: "",
    applyEnd: "",
    examDate: "",
    admitCardDate: "",
    resultDate: "",
  },
  officialLinks: {
    notification: "",
    apply: "",
    admitCard: "",
    result: "",
  },
};

const DATE_LABELS = {
  notificationDate: "Notification date",
  applyStart: "Applications open",
  applyEnd: "Last date to apply",
  examDate: "Exam date",
  admitCardDate: "Admit card date",
  resultDate: "Result date",
};

const LINK_LABELS = {
  notification: "Notification URL",
  apply: "Apply URL",
  admitCard: "Admit card URL",
  result: "Result URL",
};

const AdminSelect = ({ id, label, value, onChange, children }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-medium text-ink mb-1.5">{label}</label>
    <select id={id} className="field w-full" value={value} onChange={onChange}>{children}</select>
  </div>
);

const AdminTextarea = ({ id, label, value, onChange, rows = 4 }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-medium text-ink mb-1.5">{label}</label>
    <textarea id={id} rows={rows} className="field w-full min-h-[96px] py-2" value={value} onChange={onChange} />
  </div>
);

const toDateInput = (value) => (value ? String(value).slice(0, 10) : "");

const ExamsAdmin = () => {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(emptyExam);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [updateForm, setUpdateForm] = useState({
    type: "notification",
    title: "",
    body: "",
    officialUrl: "",
  });

  const load = async () => {
    setLoading(true);
    try {
      const data = await listAdminExams(1, 50);
      setExams(data.exams || []);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not load exams");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const setField = (name, value) => setForm((prev) => ({ ...prev, [name]: value }));
  const setDate = (name, value) => setForm((prev) => ({
    ...prev,
    dates: { ...prev.dates, [name]: value },
  }));
  const setLink = (name, value) => setForm((prev) => ({
    ...prev,
    officialLinks: { ...prev.officialLinks, [name]: value },
  }));

  const toggleCategory = (category) => {
    setForm((prev) => ({
      ...prev,
      categories: prev.categories.includes(category)
        ? prev.categories.filter((item) => item !== category)
        : [...prev.categories, category],
    }));
  };

  const startEdit = async (id) => {
    const exam = await getExamById(id);
    setEditingId(id);
    setForm({
      ...emptyExam,
      ...exam,
      state: exam.state || "",
      dates: {
        notificationDate: toDateInput(exam.dates?.notificationDate),
        applyStart: toDateInput(exam.dates?.applyStart),
        applyEnd: toDateInput(exam.dates?.applyEnd),
        examDate: toDateInput(exam.dates?.examDate),
        admitCardDate: toDateInput(exam.dates?.admitCardDate),
        resultDate: toDateInput(exam.dates?.resultDate),
      },
      officialLinks: {
        notification: exam.officialLinks?.notification || "",
        apply: exam.officialLinks?.apply || "",
        admitCard: exam.officialLinks?.admitCard || "",
        result: exam.officialLinks?.result || "",
      },
      categories: exam.categories || [],
    });
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(emptyExam);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        state: form.level === "State" ? form.state : null,
      };
      if (editingId) {
        await updateExam(editingId, payload);
        toast.success("Exam updated");
      } else {
        await createExam(payload);
        toast.success("Exam created");
      }
      resetForm();
      await load();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not save exam");
    } finally {
      setSaving(false);
    }
  };

  const handlePublishUpdate = async (e) => {
    e.preventDefault();
    if (!editingId) {
      toast.error("Select an exam first");
      return;
    }
    try {
      await publishExamUpdate(editingId, updateForm);
      toast.success("Update published and followers notified");
      setUpdateForm({ type: "notification", title: "", body: "", officialUrl: "" });
      await load();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not publish update");
    }
  };

  return (
    <div className="dash-page space-y-6">
      <header className="pb-6 border-b border-rule flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-ink">Admin</h1>
          <p className="text-base text-ink-2 mt-2">Publish exams and notify followers when official updates go live.</p>
        </div>
        <p className="text-sm text-muted">
          <span className="fig text-ink">{exams.length}</span> published
        </p>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-6 items-start">
        <section className="card overflow-hidden xl:sticky xl:top-[calc(var(--topbar-height)+var(--space-lg))]" aria-labelledby="admin-list-heading">
          <h2 id="admin-list-heading" className="text-lg font-semibold text-ink px-4 py-3 border-b border-rule">Published exams</h2>
          {loading ? (
            <div className="p-4" role="status" aria-live="polite">
              <span className="sr-only">Loading exams</span>
              <div className="space-y-2" aria-hidden>
                {[0, 1, 2, 3].map((n) => <div key={n} className="h-12 skeleton" />)}
              </div>
            </div>
          ) : (
            <ul className="max-h-[70vh] overflow-y-auto">
              {exams.map((exam) => {
                const active = editingId === exam._id;
                return (
                  <li key={exam._id} className="border-t border-rule first:border-t-0">
                    <button
                      type="button"
                      onClick={() => startEdit(exam._id)}
                      aria-current={active ? "true" : undefined}
                      className={`w-full text-left px-4 py-3 transition-colors duration-micro focus-visible:outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--color-focus)] ${
                        active ? "bg-paper-2 shadow-[inset_3px_0_0_var(--color-ink)]" : "hover:bg-paper-2"
                      }`}
                    >
                      <span className="block text-base font-medium text-ink">{exam.examName}</span>
                      <span className="flex flex-wrap items-center gap-2 mt-1">
                        <span className="text-sm text-muted">{exam.board}</span>
                        <span className="tag">{STATUS_LABELS[exam.status] || exam.status}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
              {exams.length === 0 && <li className="px-4 py-4 text-sm text-muted">No exams yet. Create the first one.</li>}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          <section className="card p-5 sm:p-6" aria-labelledby="admin-form-heading">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <h2 id="admin-form-heading" className="text-lg font-semibold text-ink">{editingId ? "Edit exam" : "Create exam"}</h2>
              {editingId && (
                <Button variant="outline" size="sm" type="button" onClick={resetForm}>New exam</Button>
              )}
            </div>
            <form onSubmit={handleSave} className="space-y-6">
              <div className="space-y-4">
                <Input label="Exam name" value={form.examName} onChange={(e) => setField("examName", e.target.value)} required />
                <Input label="Short title" value={form.shortTitle} onChange={(e) => setField("shortTitle", e.target.value)} required />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <AdminSelect id="admin-board" label="Board" value={form.board} onChange={(e) => setField("board", e.target.value)}>
                    {EXAM_BOARDS.map((board) => <option key={board}>{board}</option>)}
                  </AdminSelect>
                  <AdminSelect id="admin-status" label="Status" value={form.status} onChange={(e) => setField("status", e.target.value)}>
                    {EXAM_STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}
                  </AdminSelect>
                  <AdminSelect id="admin-level" label="Level" value={form.level} onChange={(e) => setField("level", e.target.value)}>
                    {EXAM_LEVELS.map((level) => <option key={level}>{level}</option>)}
                  </AdminSelect>
                  <AdminSelect id="admin-education" label="Education required" value={form.educationRequired} onChange={(e) => setField("educationRequired", e.target.value)}>
                    {EDUCATION_LEVELS.map((level) => <option key={level}>{level}</option>)}
                  </AdminSelect>
                </div>
                {form.level === "State" && (
                  <Input label="State" value={form.state} onChange={(e) => setField("state", e.target.value)} />
                )}
              </div>

              <fieldset>
                <legend className="text-sm font-medium text-ink mb-2">Categories</legend>
                <div className="flex flex-wrap gap-2">
                  {EXAM_CATEGORIES.map((category) => {
                    const selected = form.categories.includes(category);
                    return (
                      <button
                        key={category}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleCategory(category)}
                        className={`min-h-[36px] px-3 rounded-pill border text-sm transition-colors duration-micro ${
                          selected ? "bg-ink text-cotton border-ink" : "bg-cotton text-ink-2 border-muted hover:bg-paper-2"
                        }`}
                      >
                        {category}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset className="pt-5 border-t border-rule">
                <legend className="text-sm font-medium text-ink mb-3">Dates</legend>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {Object.keys(form.dates).map((key) => (
                    <Input
                      key={key}
                      type="date"
                      label={DATE_LABELS[key] || key}
                      value={form.dates[key] || ""}
                      onChange={(e) => setDate(key, e.target.value)}
                    />
                  ))}
                </div>
              </fieldset>

              <fieldset className="pt-5 border-t border-rule">
                <legend className="text-sm font-medium text-ink mb-3">Official links</legend>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {Object.keys(form.officialLinks).map((key) => (
                    <Input
                      key={key}
                      label={LINK_LABELS[key] || `${key} URL`}
                      value={form.officialLinks[key]}
                      onChange={(e) => setLink(key, e.target.value)}
                    />
                  ))}
                </div>
              </fieldset>

              <div className="pt-5 border-t border-rule space-y-4">
                <AdminTextarea
                  id="admin-description"
                  label="Description"
                  value={form.detailedDescription_md}
                  onChange={(e) => setField("detailedDescription_md", e.target.value)}
                />
                <AdminTextarea
                  id="admin-eligibility"
                  label="Eligibility"
                  value={form.eligibilityDescription_md}
                  onChange={(e) => setField("eligibilityDescription_md", e.target.value)}
                />
              </div>

              <div className="pt-5 border-t border-rule">
                <Button type="submit" disabled={saving} aria-busy={saving}>
                  {saving ? "Saving…" : editingId ? "Update exam" : "Create exam"}
                </Button>
              </div>
            </form>
          </section>

          {editingId && (
            <section className="card p-5 sm:p-6" aria-labelledby="admin-update-heading">
              <h2 id="admin-update-heading" className="text-lg font-semibold text-ink">Publish update</h2>
              <p className="text-sm text-muted mt-1 mb-5">Followers of this exam are notified.</p>
              <form onSubmit={handlePublishUpdate} className="space-y-4">
                <AdminSelect
                  id="admin-update-type"
                  label="Type"
                  value={updateForm.type}
                  onChange={(e) => setUpdateForm((prev) => ({ ...prev, type: e.target.value }))}
                >
                  {EXAM_UPDATE_TYPES.map((type) => (
                    <option key={type} value={type}>{UPDATE_TYPE_LABELS[type]}</option>
                  ))}
                </AdminSelect>
                <Input
                  label="Title"
                  value={updateForm.title}
                  onChange={(e) => setUpdateForm((prev) => ({ ...prev, title: e.target.value }))}
                  required
                />
                <AdminTextarea
                  id="admin-update-body"
                  label="Body"
                  rows={3}
                  value={updateForm.body}
                  onChange={(e) => setUpdateForm((prev) => ({ ...prev, body: e.target.value }))}
                />
                <Input
                  label="Official URL"
                  value={updateForm.officialUrl}
                  onChange={(e) => setUpdateForm((prev) => ({ ...prev, officialUrl: e.target.value }))}
                />
                <Button type="submit">Publish and notify followers</Button>
              </form>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

export default ExamsAdmin;

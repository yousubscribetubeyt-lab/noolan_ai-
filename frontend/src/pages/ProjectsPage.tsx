import React, { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  FileCode2,
  FolderGit2,
  MessageSquare,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useNoolan } from '../context/NoolanContext';

export const ProjectsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    projects,
    chats,
    createProject,
    updateProject,
    addProjectFile,
    removeProjectFile,
    deleteProject,
  } = useNoolan();

  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newInstr, setNewInstr] = useState('');

  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedProject = id ? projects.find((p) => p.id === id) ?? null : null;

  const [instrDraft, setInstrDraft] = useState(selectedProject?.instructions ?? '');

  // Keep draft aligned when navigating between projects
  React.useEffect(() => {
    if (selectedProject) {
      setInstrDraft(selectedProject.instructions);
      setSelectedFileId(selectedProject.files[0]?.id ?? null);
    }
  }, [selectedProject?.id]);

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const proj = createProject(newName, newDesc, newInstr);
    setCreating(false);
    setNewName('');
    setNewDesc('');
    setNewInstr('');
    navigate(`/projects/${proj.id}`);
  };

  const handleUploadProjectFiles = async (files: FileList | null) => {
    if (!selectedProject || !files) return;
    for (const f of Array.from(files).slice(0, 5)) {
      const content = await f.text();
      addProjectFile(selectedProject.id, {
        name: f.name,
        size: f.size,
        mimeType: f.type || 'text/plain',
        content: content.slice(0, 24000),
      });
    }
  };

  // Project Detail View
  if (id) {
    if (!selectedProject) {
      return (
        <AppShell title="Project not found">
          <div className="p-8 max-w-2xl mx-auto text-center space-y-4">
            <p className="font-mono text-sm text-[#E5E7EB]">Project not found.</p>
            <Link to="/projects" className="btn-terminal-outline px-4 py-2 text-xs">
              Back to Projects
            </Link>
          </div>
        </AppShell>
      );
    }

    const projectChats = chats.filter((c) => c.projectId === selectedProject.id);
    const activeFile = selectedProject.files.find((f) => f.id === selectedFileId);

    return (
      <AppShell
        title={`Projects / ${selectedProject.name}`}
        headerRight={
          <Link
            to={`/new?projectId=${selectedProject.id}`}
            className="btn-glow px-3 py-1.5 text-xs"
          >
            &gt; new_project_chat
          </Link>
        }
      >
        <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <Link
                to="/projects"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[#9CA3AF] hover:text-[#00FF9C]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>All projects</span>
              </Link>
              <h2 className="font-mono text-2xl font-bold text-[#E5E7EB]">
                {selectedProject.name}
              </h2>
              <p className="text-sm text-[#9CA3AF]">{selectedProject.description}</p>
            </div>

            <button
              type="button"
              onClick={() => {
                deleteProject(selectedProject.id);
                navigate('/projects');
              }}
              className="btn-terminal-outline px-3 py-2 text-xs text-[#FF4D4D] border-[#FF4D4D]/40 inline-flex items-center gap-1.5 self-start"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete project</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Instructions + Chats */}
            <div className="lg:col-span-6 space-y-6">
              <div className="bg-[#111821] border border-[#1F2937] rounded-[4px] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-mono text-sm font-semibold text-[#E5E7EB]">
                    Project instructions
                  </h3>
                  {savedNotice && (
                    <span className="font-mono text-xs text-[#00FF9C] inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Saved
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#9CA3AF]">
                  Injected automatically into the CyberAI system context for every chat in this
                  project.
                </p>
                <textarea
                  rows={4}
                  value={instrDraft}
                  onChange={(e) => setInstrDraft(e.target.value)}
                  placeholder="Describe coding conventions, framework targets, or output rules..."
                  className="w-full bg-[#0A0E14] border border-[#1F2937] focus:border-[#00FF9C] rounded-[4px] p-3 text-xs font-mono text-[#E5E7EB] focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      updateProject(selectedProject.id, { instructions: instrDraft });
                      setSavedNotice(true);
                      setTimeout(() => setSavedNotice(false), 1500);
                    }}
                    className="btn-glow px-4 py-1.5 text-xs"
                  >
                    Save instructions
                  </button>
                </div>
              </div>

              {/* Project Chats */}
              <div className="bg-[#111821] border border-[#1F2937] rounded-[4px] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-mono text-sm font-semibold text-[#E5E7EB]">
                    Project chats ({projectChats.length})
                  </h3>
                  <Link
                    to={`/new?projectId=${selectedProject.id}`}
                    className="font-mono text-xs text-[#00FF9C] hover:underline"
                  >
                    + Start chat
                  </Link>
                </div>

                {projectChats.length === 0 ? (
                  <p className="text-xs text-[#9CA3AF] py-3">
                    No chats assigned to this project yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#1F2937] border border-[#1F2937] rounded-[4px] bg-[#0A0E14]">
                    {projectChats.map((chat) => (
                      <Link
                        key={chat.id}
                        to={`/chat/${chat.id}`}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-[#0D2621]/50 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <MessageSquare className="w-4 h-4 text-[#00FF9C] shrink-0" />
                          <span className="text-xs text-[#E5E7EB] truncate">{chat.title}</span>
                        </div>
                        <span className="font-mono text-[11px] text-[#9CA3AF] shrink-0 tabular-nums">
                          {chat.messages.length} msgs
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Project Files */}
            <div className="lg:col-span-6 bg-[#111821] border border-[#1F2937] rounded-[4px] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-mono text-sm font-semibold text-[#E5E7EB]">
                    Project knowledge files ({selectedProject.files.length})
                  </h3>
                  <p className="text-xs text-[#9CA3AF]">
                    Text &amp; code files included with project chat requests.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-terminal-outline px-3 py-1.5 text-xs inline-flex items-center gap-1.5 shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Add file</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => void handleUploadProjectFiles(e.target.files)}
                />
              </div>

              {selectedProject.files.length === 0 ? (
                <div className="p-6 bg-[#0A0E14] border border-[#1F2937] rounded-[4px] text-center text-xs text-[#9CA3AF]">
                  Upload source files or docs to share context across chats in this project.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {selectedProject.files.map((file) => (
                      <div
                        key={file.id}
                        className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-[4px] border font-mono text-xs cursor-pointer ${
                          activeFile?.id === file.id
                            ? 'bg-[#0D2621] border-[#00FF9C]/50 text-[#00FF9C]'
                            : 'bg-[#0A0E14] border-[#1F2937] text-[#E5E7EB]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedFileId(file.id)}
                          className="inline-flex items-center gap-1.5"
                        >
                          <FileCode2 className="w-3.5 h-3.5" />
                          <span>{file.name}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => removeProjectFile(selectedProject.id, file.id)}
                          className="text-[#9CA3AF] hover:text-[#FF4D4D]"
                          aria-label="Remove file"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {activeFile && (
                    <pre className="p-3.5 bg-[#0A0E14] border border-[#1F2937] rounded-[4px] font-mono text-xs text-[#E5E7EB] max-h-80 overflow-auto leading-relaxed">
                      <code>{activeFile.content}</code>
                    </pre>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  // Projects Grid View
  return (
    <AppShell
      title="Projects"
      headerRight={
        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          className="btn-glow px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>&gt; new_project</span>
        </button>
      }
    >
      <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-mono text-xl font-bold text-[#E5E7EB]">Projects</h2>
            <p className="text-sm text-[#9CA3AF] mt-1">
              Organize instructions, reference files, and chat threads by repository or domain.
            </p>
          </div>
        </div>

        {creating && (
          <form
            onSubmit={handleCreateProject}
            className="bg-[#111821] border border-[#00FF9C]/40 rounded-[4px] p-5 space-y-4"
          >
            <h3 className="font-mono text-sm font-semibold text-[#00FF9C]">
              Create new project
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="font-mono text-xs text-[#9CA3AF]">Project name</label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Auth Microservice"
                  className="w-full bg-[#0A0E14] border border-[#1F2937] focus:border-[#00FF9C] rounded-[4px] px-3 py-2 text-sm text-[#E5E7EB] focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-mono text-xs text-[#9CA3AF]">Short description</label>
                <input
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="JWT verification and rate-limiting service"
                  className="w-full bg-[#0A0E14] border border-[#1F2937] focus:border-[#00FF9C] rounded-[4px] px-3 py-2 text-sm text-[#E5E7EB] focus:outline-none"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="font-mono text-xs text-[#9CA3AF]">
                Custom instructions (optional)
              </label>
              <textarea
                rows={2}
                value={newInstr}
                onChange={(e) => setNewInstr(e.target.value)}
                placeholder="Use strict TypeScript and Express middleware patterns..."
                className="w-full bg-[#0A0E14] border border-[#1F2937] focus:border-[#00FF9C] rounded-[4px] p-3 text-xs font-mono text-[#E5E7EB] focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="btn-terminal-outline px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="btn-glow px-4 py-2 text-xs">
                Create project
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {projects.map((proj) => {
            const chatCount = chats.filter((c) => c.projectId === proj.id).length;
            return (
              <Link
                key={proj.id}
                to={`/projects/${proj.id}`}
                className="bg-[#111821] hover:bg-[#0D2621]/50 border border-[#1F2937] hover:border-[#00FF9C]/50 rounded-[4px] p-5 flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="p-2 rounded-[4px] bg-[#0A0E14] border border-[#1F2937]">
                      <FolderGit2 className="w-4 h-4 text-[#38BDF8]" />
                    </span>
                    <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                      {proj.files.length} files · {chatCount} chats
                    </span>
                  </div>
                  <h3 className="font-mono text-base font-semibold text-[#E5E7EB]">
                    {proj.name}
                  </h3>
                  <p className="text-xs text-[#9CA3AF] leading-relaxed line-clamp-2">
                    {proj.description || 'No description provided.'}
                  </p>
                </div>
                <span className="font-mono text-xs text-[#00FF9C]">Open workspace →</span>
              </Link>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
};

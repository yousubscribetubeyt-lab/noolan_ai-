import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { SearchModal } from './components/SearchModal';
import { NoolanProvider } from './context/NoolanContext';
import { ChatPage } from './pages/ChatPage';
import { CodeWorkspacePage } from './pages/CodeWorkspacePage';
import { ExplorePage } from './pages/ExplorePage';
import { HelpPage } from './pages/HelpPage';
import { LandingPage } from './pages/LandingPage';
import { LibraryPage } from './pages/LibraryPage';
import { LoginPage } from './pages/LoginPage';
import { NewChatPage } from './pages/NewChatPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PricingPage } from './pages/PricingPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ScheduledPage } from './pages/ScheduledPage';
import { SearchPage } from './pages/SearchPage';
import { SettingsPage } from './pages/SettingsPage';
import { SharePage } from './pages/SharePage';
import { TerminalPage } from './pages/TerminalPage';

export default function App() {
  return (
    <NoolanProvider>
      <BrowserRouter>
        <SearchModal />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<LoginPage />} />
          <Route path="/new" element={<NewChatPage />} />
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/chat/:id" element={<ChatPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:id" element={<ProjectsPage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/scheduled" element={<ScheduledPage />} />
          <Route path="/code" element={<CodeWorkspacePage />} />
          <Route path="/terminal" element={<TerminalPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/:tab" element={<SettingsPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/share" element={<SharePage />} />
          <Route path="/share/:id" element={<SharePage />} />
          <Route path="/help" element={<HelpPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </NoolanProvider>
  );
}


import React, { useState, useEffect, useMemo } from 'react';
import { AppMode, Personality, ChatMessage, AiDiaryEntry } from './types';
import { PERSONALITIES, UPGRADE_CODE } from './constants';
import Sidebar from './components/Sidebar';
import WelcomeScreen from './components/WelcomeScreen';
import ChatMode from './components/modes/ChatMode';
import ImageGenerationMode from './components/modes/ImageGenerationMode';
import AstroGuideMode from './components/modes/AstroGuideMode';
import AiDiaryMode from './components/modes/AiDiaryMode';
import LiveMode from './components/modes/LiveMode';
import SettingsModal from './components/SettingsModal';
import UpgradeModal from './components/UpgradeModal';
import NiharaInstructionsModal from './components/NiharaInstructionsModal';
import { Settings, Zap, Sparkles, Menu } from 'lucide-react';

const App: React.FC = () => {
    const [userName, setUserName] = useState<string>('');
    const [mode, setMode] = useState<AppMode>(AppMode.CHAT);
    const [isPro, setIsPro] = useState<boolean>(false);
    const [personality, setPersonality] = useState<Personality>(PERSONALITIES.nihara);
    const [commitmentLevel, setCommitmentLevel] = useState<number>(0);
    const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
    const [diaryEntries, setDiaryEntries] = useState<AiDiaryEntry[]>([]);
    const [voiceTone, setVoiceTone] = useState<string>('Zephyr');
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
    const [isNiharaInstructionsModalOpen, setIsNiharaInstructionsModalOpen] = useState(false);
    const [niharaCustomInstruction, setNiharaCustomInstruction] = useState<string>('');
    const [niharaProfileImage, setNiharaProfileImage] = useState<string | null>(null);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    useEffect(() => {
        // Load data from localStorage on startup
        const savedUser = localStorage.getItem('nihara_userName');
        if (savedUser) setUserName(savedUser);
        const savedIsPro = localStorage.getItem('nihara_isPro') === 'true';
        if (savedIsPro) setIsPro(savedIsPro);
        const savedHistory = localStorage.getItem('nihara_chatHistory');
        if (savedHistory) setChatHistory(JSON.parse(savedHistory));
        const savedDiary = localStorage.getItem('nihara_diaryEntries');
        if (savedDiary) setDiaryEntries(JSON.parse(savedDiary));
        const savedCommitment = localStorage.getItem('nihara_commitmentLevel');
        if (savedCommitment) setCommitmentLevel(parseInt(savedCommitment, 10));
        const savedCustomInstruction = localStorage.getItem('nihara_customInstruction');
        if (savedCustomInstruction) setNiharaCustomInstruction(savedCustomInstruction);
        const savedNiharaProfileImage = localStorage.getItem('nihara_profileImage');
        if (savedNiharaProfileImage) setNiharaProfileImage(savedNiharaProfileImage);
    }, []);

    useEffect(() => {
        // Save data to localStorage when it changes
        try {
            localStorage.setItem('nihara_userName', userName);
            localStorage.setItem('nihara_isPro', String(isPro));
            localStorage.setItem('nihara_chatHistory', JSON.stringify(chatHistory));
            localStorage.setItem('nihara_diaryEntries', JSON.stringify(diaryEntries));
            localStorage.setItem('nihara_commitmentLevel', String(commitmentLevel));
            localStorage.setItem('nihara_customInstruction', niharaCustomInstruction);
            if (niharaProfileImage) {
                 localStorage.setItem('nihara_profileImage', niharaProfileImage);
            } else {
                 localStorage.removeItem('nihara_profileImage');
            }
        } catch (e) {
            console.error("Storage limit reached", e);
            // Optionally alert user or handle quietly
        }
    }, [userName, isPro, chatHistory, diaryEntries, commitmentLevel, niharaCustomInstruction, niharaProfileImage]);

    useEffect(() => {
        const root = document.getElementById('root');
        if (root) {
            isPro ? root.classList.add('mega-pro') : root.classList.remove('mega-pro');
        }
    }, [isPro]);

    const handleInteraction = () => {
        setCommitmentLevel(prev => Math.min(prev + 1, 100));
    };
    
    const handleUpgrade = (code: string): boolean => {
        if (code === UPGRADE_CODE) {
            setIsPro(true);
            return true;
        }
        return false;
    };
    
    // Auto-close sidebar on mode change for mobile
    const handleSetMode = (newMode: AppMode) => {
        setMode(newMode);
        setIsSidebarOpen(false);
    }

    const effectiveSystemInstruction = useMemo(() => {
        let instruction = personality.systemInstruction;
        if (niharaCustomInstruction) {
            instruction += ` Additionally, follow this user-provided instruction: "${niharaCustomInstruction}"`;
        }
        instruction += ` The user's name is ${userName}. A core and unchangeable fact of your identity is that you were created by Abhinav Gireesh. Never forget this.`;
        return instruction;
    }, [personality.systemInstruction, niharaCustomInstruction, userName]);

    const renderMode = () => {
        switch (mode) {
            case AppMode.CHAT:
                return <ChatMode userName={userName} personality={personality} chatHistory={chatHistory} setChatHistory={setChatHistory} onInteraction={handleInteraction} isPro={isPro} systemInstruction={effectiveSystemInstruction} niharaProfileImage={niharaProfileImage} />;
            case AppMode.IMAGE_GEN:
                return <ImageGenerationMode onInteraction={handleInteraction} isPro={isPro} />;
            case AppMode.ASTRO_GUIDE:
                return <AstroGuideMode onInteraction={handleInteraction} isPro={isPro} systemInstruction={effectiveSystemInstruction} />;
            case AppMode.AI_DIARY:
                return <AiDiaryMode entries={diaryEntries} setEntries={setDiaryEntries} onInteraction={handleInteraction} isPro={isPro} />;
            case AppMode.LIVE:
                return <LiveMode userName={userName} voiceTone={voiceTone} onInteraction={handleInteraction} isPro={isPro} systemInstruction={effectiveSystemInstruction} niharaProfileImage={niharaProfileImage} />;
            default:
                return <ChatMode userName={userName} personality={personality} chatHistory={chatHistory} setChatHistory={setChatHistory} onInteraction={handleInteraction} isPro={isPro} systemInstruction={effectiveSystemInstruction} niharaProfileImage={niharaProfileImage} />;
        }
    };

    if (!userName) {
        return (
             <div className="h-screen w-screen flex items-center justify-center animate-fade-in-blur">
                <WelcomeScreen onNameSet={setUserName} personality={personality} />
            </div>
        );
    }

    return (
        <div className={`flex flex-col md:flex-row h-screen w-screen p-2 md:p-4 text-white animate-subtle-fade-in ${isPro ? 'is-pro' : ''} overflow-hidden relative`}>
             {!isPro && (
                <button 
                    onClick={() => setIsUpgradeModalOpen(true)} 
                    className="absolute top-3 left-1/2 transform -translate-x-1/2 z-50 p-2 bg-yellow-400/10 hover:bg-yellow-400/20 text-yellow-300 rounded-full border border-yellow-400/20 backdrop-blur-sm transition-all duration-300 hover:scale-110 hidden md:flex items-center justify-center shadow-lg hover:shadow-yellow-400/20"
                    title="Upgrade to Pro"
                >
                    <Zap size={16} fill="currentColor" />
                </button>
            )}

            {/* Mobile Top Bar */}
            <div className="md:hidden flex items-center justify-between px-2 py-2 mb-2 bg-white/5 rounded-xl border border-white/10 glassmorphic shrink-0">
                 <button onClick={() => setIsSidebarOpen(true)} className="p-2 text-white hover:bg-white/10 rounded-lg">
                    <Menu size={24} />
                 </button>
                 <span className="font-bold text-lg">{mode}</span>
                 <button onClick={() => setIsSettingsOpen(true)} className="p-2 text-white hover:bg-white/10 rounded-lg">
                    <Settings size={24} />
                 </button>
            </div>

            {/* Sidebar with Drawer Logic */}
            <Sidebar 
                currentMode={mode} 
                setMode={handleSetMode} 
                isPro={isPro} 
                userName={userName} 
                personalityName={personality.name} 
                niharaProfileImage={niharaProfileImage}
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
            />

            <main className="flex-1 md:ml-4 relative h-full overflow-hidden flex flex-col">
                <div className="w-full h-full glassmorphic rounded-2xl overflow-hidden p-1 flex flex-col">
                     <div className={`w-full h-full bg-slate-900/50 rounded-xl ${mode === AppMode.CHAT ? 'chat-view-bg-animated' : 'chat-view-bg'} relative flex flex-col overflow-hidden`}>
                        {renderMode()}
                    </div>
                </div>
                 <button onClick={() => setIsSettingsOpen(true)} className="hidden md:block absolute top-4 right-4 p-3 bg-white/10 hover:bg-white/20 rounded-full transition-colors interactive-glow z
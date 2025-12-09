
import React from 'react';
import { AppMode } from '../types';
import { MessageSquare, Image, Star, BookLock, Mic, ArrowUpCircle, X } from 'lucide-react';

interface SidebarProps {
    currentMode: AppMode;
    setMode: (mode: AppMode) => void;
    isPro: boolean;
    userName: string;
    personalityName: string;
    niharaProfileImage: string | null;
    isOpen: boolean; // For mobile drawer state
    onClose: () => void; // For closing mobile drawer
}

const NavItem: React.FC<{ icon: React.ReactNode; label: AppMode; currentMode: AppMode; setMode: (mode: AppMode) => void; isPro: boolean }> = ({ icon, label, currentMode, setMode, isPro }) => {
    const isActive = currentMode === label;
    const proClass = 'text-pro-text hover:bg-pro-accent/20';
    const baseClass = 'text-base-text hover:bg-base-accent/20';
    const activeProClass = 'bg-pro-accent/30 text-white shadow-lg';
    const activeBaseClass = 'bg-base-accent/30 text-white shadow-lg';
    
    const colors = isPro ? { base: proClass, active: activeProClass } : { base: baseClass, active: activeBaseClass };

    return (
        <button
            onClick={() => setMode(label)}
            className={`flex items-center w-full px-4 py-3 my-1 rounded-lg transition-all duration-200 ${colors.base} ${isActive ? colors.active : ''} interactive-glow`}
        >
            {icon}
            <span className="ml-4 font-semibold">{label}</span>
        </button>
    );
};


const Sidebar: React.FC<SidebarProps> = ({ currentMode, setMode, isPro, userName, personalityName, niharaProfileImage, isOpen, onClose }) => {
    const avatarInitial = personalityName.charAt(0).toUpperCase();

    return (
        <>
            {/* Mobile Overlay */}
            {isOpen && (
                <div 
                    className="md:hidden fixed inset-0 mobile-drawer-overlay z-40" 
                    onClick={onClose}
                />
            )}

            {/* Sidebar Content */}
            <aside className={`
                fixed md:static inset-y-0 left-0 z-50
                w-72 md:w-64 p-4 flex flex-col glassmorphic rounded-r-2xl md:rounded-2xl
                transform transition-transform duration-300 ease-out
                ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
            `}>
                <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center">
                        {isPro && niharaProfileImage ? (
                            <div className="w-12 h-12 rounded-full overflow-hidden flex-shrink-0 border-2 border-white/20">
                                <img src={niharaProfileImage} alt="Nihara Profile" className="w-full h-full object-cover" />
                            </div>
                        ) : (
                            <div className={`w-12 h-12 rounded-full flex items-center justify-center text-2xl font-bold text-white ${isPro ? 'bg-purple-500' : 'bg-blue-500'}`}>
                                {avatarInitial}
                            </div>
                        )}
                        <div className="ml-3">
                            <h1 className={`text-xl font-bold ${isPro ? 'text-purple-400' : 'text-white'}`}>{personalityName}</h1>
                            {userName && <p className="text-sm text-gray-400">for {userName}</p>}
                        </div>
                    </div>
                    {/* Mobile Close Button */}
                    <button onClick={onClose} className="md:hidden p-2 text-gray-400 hover:text-white">
                        <X size={24} />
                    </button>
                </div>

                <nav className="flex-1 overflow-y-auto">
                    <NavItem icon={<MessageSquare />} label={AppMode.CHAT} currentMode={currentMode} setMode={setMode} isPro={isPro} />
                    <NavItem icon={<Image />} label={AppMode.IMAGE_GEN} currentMode={currentMode} setMode={setMode} isPro={isPro} />
                    <NavItem icon={<Star />} label={AppMode.ASTRO_GUIDE} currentMode={currentMode} setMode={setMode} isPro={isPro} />
                    <NavItem icon={<BookLock />} label={AppMode.AI_DIARY} currentMode={currentMode} setMode={setMode} isPro={isPro} />
                    <NavItem icon={<Mic />} label={AppMode.LIVE} currentMode={currentMode} setMode={setMode} isPro={isPro} />
                </nav>

                <div className="mt-auto pt-4">
                    {isPro && (
                         <div className="w-full flex items-center justify-center px-4 py-3 rounded-lg bg-gradient-to-r from-pink-500 to-yellow-500 text-white font-bold shadow-lg">
                           <ArrowUpCircle className="mr-2 animate-pulse"/>
                            Mega Pro Active
                        </div>
                    )}
                </div>
            </aside>
        </>
    );
};

export default Sidebar;

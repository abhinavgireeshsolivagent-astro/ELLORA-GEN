
import React, { useState, useEffect } from 'react';
import { Personality } from '../types';
import { PERSONALITIES, VOICE_TONES } from '../constants';
import { X, Heart, Image as ImageIcon, UploadCloud } from 'lucide-react';

interface SettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    isPro: boolean;
    currentPersonality: Personality;
    onPersonalityChange: (p: Personality) => void;
    currentVoiceTone: string;
    onVoiceToneChange: (v: string) => void;
    commitmentLevel: number;
    niharaCustomInstruction: string;
    onNiharaCustomInstructionChange: (instruction: string) => void;
    niharaProfileImage: string | null;
    onNiharaProfileImageChange: (imageUrl: string | null) => void;
}

const fileToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = (error) => reject(error);
    });

const SettingsModal: React.FC<SettingsModalProps> = ({
    isOpen,
    onClose,
    isPro,
    currentPersonality,
    onPersonalityChange,
    currentVoiceTone,
    onVoiceToneChange,
    commitmentLevel,
    niharaCustomInstruction,
    onNiharaCustomInstructionChange,
    niharaProfileImage,
    onNiharaProfileImageChange,
}) => {
    const [tempNiharaProfileImageFile, setTempNiharaProfileImageFile] = useState<File | null>(null);
    const [tempNiharaProfileImagePreview, setTempNiharaProfileImagePreview] = useState<string | null>(niharaProfileImage);

    useEffect(() => {
        if (isOpen) {
            setTempNiharaProfileImagePreview(niharaProfileImage);
            setTempNiharaProfileImageFile(null);
        }
    }, [isOpen, niharaProfileImage]);

    if (!isOpen) return null;

    const accentColorClass = isPro ? 'purple-500' : 'blue-500'; 
    const accentColorTextClass = isPro ? 'text-purple-400' : 'text-blue-500';
    const accentBgClass = isPro ? 'bg-purple-600' : 'bg-blue-500';
    const accentHoverBgClass = isPro ? 'hover:bg-purple-700' : 'hover:bg-blue-600';

    const handleProfileImageChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            // Updated limit to 100MB as requested
            if (file.size > 100 * 1024 * 1024) { 
                alert("Image size must be less than 100MB.");
                event.target.value = '';
                setTempNiharaProfileImageFile(null);
                setTempNiharaProfileImagePreview(niharaProfileImage);
                return;
            }
            setTempNiharaProfileImageFile(file);
            const preview = URL.createObjectURL(file);
            setTempNiharaProfileImagePreview(preview);
        } else {
            setTempNiharaProfileImageFile(null);
            setTempNiharaProfileImagePreview(niharaProfileImage);
        }
    };

    const handleSaveProfileImage = async () => {
        if (tempNiharaProfileImageFile) {
            try {
                const base64Image = await fileToBase64(tempNiharaProfileImageFile);
                onNiharaProfileImageChange(base64Image);
                alert("Nihara's profile image updated!");
            } catch (error) {
                console.error("Error converting file to base64:", error);
                alert("Failed to process image. It might be too large for this browser session.");
            }
        } else if (tempNiharaProfileImagePreview === null) {
            onNiharaProfileImageChange(null);
            alert("Nihara's profile image cleared!");
        } else {
            // No changes
            alert("No changes to save.");
        }
    };
    
    return (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 animate-subtle-fade-in p-4">
            <div className="glassmorphic rounded-2xl shadow-2xl p-8 w-full max-w-2xl relative overflow-y-auto max-h-[90vh]">
                <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-white transition">
                    <X />
                </button>
                <h2 className="text-3xl font-bold mb-6 text-center">Settings</h2>

                {/* Commitment Level */}
                <div className="mb-8">
                    <h3 className="text-xl font-semibold mb-3 flex items-center">
                        <Heart className={`mr-2 ${accentColorTextClass}`} /> Commitment Level
                    </h3>
                    <div className="w-full bg-white/10 rounded-full h-4">
                        <div
                            className={`${accentBgClass} h-4 rounded-full transition-all duration-500`}
                            style={{ width: `${commitmentLevel}%` }}
                        ></div>
                    </div>
                    <p className="text-sm text-gray-400 mt-2 text-center">{commitmentLevel}% - Our bond grows with every interaction!</p>
                </div>

                {/* Nihara Profile Image (Pro Only) - ENHANCED UI */}
                {isPro && (
                    <div className="mb-8 p-6 bg-white/5 rounded-xl border border-white/10">
                        <h3 className="text-xl font-semibold mb-4 flex items-center">
                            <ImageIcon className={`mr-2 ${accentColorTextClass}`} /> Personalize Nihara
                        </h3>
                        <div className="flex flex-col md:flex-row items-center gap-6">
                            <div className="relative group">
                                <div className="w-32 h-32 rounded-full bg-black/40 flex items-center justify-center overflow-hidden border-2 border-white/20 shadow-lg">
                                    {tempNiharaProfileImagePreview ? (
                                        <img src={tempNiharaProfileImagePreview} alt="Nihara Profile Preview" className="w-full h-full object-cover" />
                                    ) : (
                                        <ImageIcon className="w-12 h-12 text-white/30" />
                                    )}
                                </div>
                                <div className="absolute inset-0 rounded-full bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity pointer-events-none">
                                    <span className="text-xs font-bold text-white">Preview</span>
                                </div>
                            </div>

                            <div className="flex-grow w-full">
                                <label className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-white/30 rounded-lg cursor-pointer hover:bg-white/5 transition-colors group ${accentColorTextClass}`}>
                                    <div className="flex flex-col items-center justify-center pt-5 pb-6">
                                        <UploadCloud className="w-8 h-8 mb-3 opacity-70 group-hover:scale-110 transition-transform"/>
                                        <p className="mb-2 text-sm text-gray-300"><span className="font-semibold">Click to upload</span> from gallery</p>
                                        <p className="text-xs text-gray-500">Max 100MB (Enhanced)</p>
                                    </div>
                                    <input type="file" className="hidden" accept="image/*" onChange={handleProfileImageChange} />
                                </label>
                                {tempNiharaProfileImageFile && (
                                    <p className="text-xs text-green-400 mt-2 text-center truncate">Selected: {tempNiharaProfileImageFile.name}</p>
                                )}
                            </div>
                        </div>
                        <div className="flex gap-3 mt-4 justify-end">
                            <button onClick={() => { setTempNiharaProfileImageFile(null); setTempNiharaProfileImagePreview(null); }} className="px-4 py-2 rounded-lg bg-red-500/20 text-red-300 hover:bg-red-500/40 transition">Remove</button>
                            <button onClick={handleSaveProfileImage} className={`px-6 py-2 rounded-lg text-white font-bold ${accentBgClass} ${accentHoverBgClass} shadow-lg hover:shadow-${accentColorClass}/50 transition-all`}>Save Photo</button>
                        </div>
                    </div>
                )}

                {/* Personality Selector */}
                <div className="mb-8">
                    <h3 className="text-xl font-semibold mb-4">AI Personality</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {Object.values(PERSONALITIES).map((p) => (
                            <button
                                key={p.id}
                                onClick={() => onPersonalityChange(p)}
                                className={`p-4 rounded-lg border-2 transition-all duration-200 ${
                                    currentPersonality.id === p.id
                                        ? `border-${accentColorClass} bg-white/10 scale-105`
                                        : 'border-transparent bg-white/5 hover:border-white/50'
                                }`}
                            >
                                <div className={`w-10 h-10 rounded-full ${p.avatarColor} mx-auto mb-2 flex items-center justify-center text-xl font-bold`}>{p.name.charAt(0)}</div>
                                <h4 className="font-bold text-lg">{p.name}</h4>
                                <p className="text-sm text-gray-400">{p.description}</p>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Voice Tone Selector */}
                <div className="mb-8">
                    <h3 className="text-xl font-semibold mb-4">Live Mode Voice</h3>
                    <div className="flex flex-wrap gap-3">
                        {VOICE_TONES.map(voice => (
                            <button key={voice.id} onClick={() => onVoiceToneChange(voice.id)}
                                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors duration-200 ${
                                    currentVoiceTone === voice.id ? `${accentBgClass} text-white` : 'bg-white/10 hover:bg-white/20'
                                }`}
                            >
                                {voice.name}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SettingsModal;

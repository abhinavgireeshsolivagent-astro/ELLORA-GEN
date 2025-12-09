
import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, FunctionDeclaration, Type } from '@google/genai';
import { LiveServerMessage, Modality, Blob as GenAiBlob } from '@google/genai';
import { Mic, PhoneOff, Loader2, AudioWaveform, Camera, CameraOff } from 'lucide-react';
import { API_KEY as LOCAL_API_KEY } from '../../apiKey';

interface LiveModeProps {
    userName: string;
    voiceTone: string;
    onInteraction: () => void;
    isPro: boolean;
    systemInstruction: string;
    niharaProfileImage: string | null;
}

const FRAME_RATE = 1;
const JPEG_QUALITY = 0.7;

function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

const blobToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const base64data = reader.result as string;
            resolve(base64data.split(',')[1]);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
};


const LiveMode: React.FC<LiveModeProps> = ({ userName, voiceTone, onInteraction, isPro, systemInstruction, niharaProfileImage }) => {
    const [isConnecting, setIsConnecting] = useState(false);
    const [isActive, setIsActive] = useState(false);
    const [isAiSpeaking, setIsAiSpeaking] = useState(false);
    const [isCameraOn, setIsCameraOn] = useState(false);
    const [status, setStatus] = useState('Tap to speak');
    const [transcription, setTranscription] = useState<{ user: string, ai: string }[]>([]);
    const [currentTurn, setCurrentTurn] = useState({ user: '', ai: '' });
    
    const sessionRef = useRef<any | null>(null);
    const sessionPromiseRef = useRef<Promise<any> | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const outputAudioContextRef = useRef<AudioContext | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const videoStreamRef = useRef<MediaStream | null>(null);
    const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
    const mediaStreamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const frameIntervalRef = useRef<number | null>(null);
    const transcriptionEndRef = useRef<HTMLDivElement>(null);
    
    const nextStartTimeRef = useRef(0);
    const outputSourcesRef = useRef(new Set<AudioBufferSourceNode>());

    const proAccent = 'purple-400';
    const baseAccent = 'blue-500';
    const accentColor = isPro ? proAccent : baseAccent;
    
    useEffect(() => {
        transcriptionEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [transcription, currentTurn]);

    const decodeAudioData = async (data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number): Promise<AudioBuffer> => {
        const dataInt16 = new Int16Array(data.buffer);
        const frameCount = dataInt16.length / numChannels;
        const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
        for (let channel = 0; channel < numChannels; channel++) {
            const channelData = buffer.getChannelData(channel);
            for (let i = 0; i < frameCount; i++) {
                channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
            }
        }
        return buffer;
    };
    
    const stopAudioPlayback = () => {
        outputSourcesRef.current.forEach(source => {
            source.stop();
        });
        outputSourcesRef.current.clear();
        nextStartTimeRef.current = 0;
        setIsAiSpeaking(false);
    };

    const stopCamera = () => {
        if (frameIntervalRef.current) {
            clearInterval(frameIntervalRef.current);
            frameIntervalRef.current = null;
        }
        if (videoStreamRef.current) {
            videoStreamRef.current.getTracks().forEach(track => track.stop());
            videoStreamRef.current = null;
        }
        if (videoRef.current) {
            videoRef.current.srcObject = null;
        }
        setIsCameraOn(false);
    };

    const startConversation = async () => {
        if (isActive || isConnecting) return;
        
        const key = process.env.API_KEY || LOCAL_API_KEY;

        if (!key || key === "YOUR_GEMINI_API_KEY_HERE" || key === "") {
            setStatus("API Key not found in environment or apiKey.ts");
            return;
        }

        setIsConnecting(true);
        setStatus('Initializing...');
        onInteraction();
        
        try {
            const ai = new GoogleGenAI({ apiKey: key });
            audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
            outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            
            streamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });

            const openAppFunctionDeclaration: FunctionDeclaration = {
                name: 'openApp',
                parameters: {
                    type: Type.OBJECT,
                    description: 'Opens a specified application or website when requested by the user.',
                    properties: {
                        appName: {
                            type: Type.STRING,
                            description: 'The name of the application to open (e.g., "WhatsApp", "Instagram", "Facebook", "YouTube", "Twitter", "Spotify", "Netflix", "Gmail", "Google", "Maps").',
                            enum: ['WhatsApp', 'Instagram', 'Facebook', 'YouTube', 'Twitter', 'Spotify', 'Netflix', 'Gmail', 'Google', 'Maps'],
                        },
                    },
                    required: ['appName'],
                },
            };

            let liveSystemInstruction = systemInstruction;
            if (isCameraOn) {
                liveSystemInstruction += ` CRITICAL: You are receiving a live video feed. React to it!`;
            }

            const sessionPromise = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                config: {
                    responseModalities: [Modality.AUDIO],
                    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceTone }}},
                    systemInstruction: liveSystemInstruction,
                    outputAudioTranscription: {},
                    inputAudioTranscription: {},
                    tools: [{ functionDeclarations: [openAppFunctionDeclaration] }],
                },
                callbacks: {
                    onopen: () => {
                        setStatus('Connection live. Listening...');
                        setIsConnecting(false);
                        setIsActive(true);

                        if (streamRef.current && audioContextRef.current) {
                            const source = audioContextRef.current.createMediaStreamSource(streamRef.current);
                            mediaStreamSourceRef.current = source;
                            const scriptProcessor = audioContextRef.current.createScriptProcessor(4096, 1, 1);
                            scriptProcessorRef.current = scriptProcessor;

                            scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
                                const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                                const l = inputData.length;
                                const int16 = new Int16Array(l);
                                for (let i = 0; i < l; i++) {
                                    int16[i] = inputData[i] * 32768;
                                }
                                const pcmBlob: GenAiBlob = {
                                    data: encode(new Uint8Array(int16.buffer)),
                                    mimeType: 'audio/pcm;rate=16000',
                                };
                                sessionPromise.then(session => session.sendRealtimeInput({ media: pcmBlob }));
                            };
                            source.connect(scriptProcessor);
                            scriptProcessor.connect(audioContextRef.current.destination);
                        }
                    },
                    onmessage: async (message: LiveServerMessage) => {
                        if (message.serverContent?.inputTranscription) {
                            setCurrentTurn(prev => ({...prev, user: prev.user + message.serverContent.inputTranscription.text}));
                        }
                        if (message.serverContent?.outputTranscription) {
                            if(!isAiSpeaking) setIsAiSpeaking(true);
                            setStatus('Nihara is speaking...');
                            setCurrentTurn(prev => ({...prev, ai: prev.ai + message.serverContent.outputTranscription.text}));
                        }
                        if (message.serverContent?.turnComplete) {
                            const finalTurn = {...currentTurn};
                            if (finalTurn.user || finalTurn.ai) {
                                setTranscription(prev => [...prev, finalTurn]);
                            }
                            setCurrentTurn({ user: '', ai: '' });
                            if (isActive) setStatus('Listening...');
                        }
                        if (message.toolCall) {
                            for (const fc of message.toolCall.functionCalls) {
                                if (fc.name === 'openApp') {
                                    const appName = fc.args.appName as string;
                                    let result = "opened";
                                    const urlMap: Record<string, string> = {
                                        'WhatsApp': 'https://web.whatsapp.com/',
                                        'Instagram': 'https://www.instagram.com/',
                                        'Facebook': 'https://www.facebook.com/',
                                        'YouTube': 'https://www.youtube.com/',
                                        'Twitter': 'https://twitter.com/',
                                        'Spotify': 'https://open.spotify.com/',
                                        'Netflix': 'https://www.netflix.com/',
                                        'Gmail': 'https://mail.google.com/',
                                        'Google': 'https://www.google.com/',
                                        'Maps': 'https://maps.google.com/'
                                    };
                                    
                                    try {
                                        const url = urlMap[appName];
                                        if (url) {
                                            window.open(url, '_blank');
                                            console.log(`Opening ${appName}`);
                                        } else {
                                             result = `App not found in map: ${appName}`;
                                        }
                                    } catch (e) {
                                        result = `Failed to open ${appName}`;
                                    }
                                    sessionPromise.then((session) => {
                                        session.sendToolResponse({
                                            functionResponses: {
                                                id : fc.id,
                                                name: fc.name,
                                                response: { result: result },
                                            }
                                        });
                                    });
                                }
                            }
                        }
                        if (message.serverContent?.interrupted) {
                            stopAudioPlayback();
                        }
                        const audioData = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
                        if (audioData && outputAudioContextRef.current) {
                            setIsAiSpeaking(true);
                            const decodedData = Uint8Array.from(atob(audioData), c => c.charCodeAt(0));
                            const audioBuffer = await decodeAudioData(decodedData, outputAudioContextRef.current, 24000, 1);
                            
                            const sourceNode = outputAudioContextRef.current.createBufferSource();
                            sourceNode.buffer = audioBuffer;
                            sourceNode.connect(outputAudioContextRef.current.destination);

                            const currentTime = outputAudioContextRef.current.currentTime;
                            const startTime = Math.max(currentTime, nextStartTimeRef.current);
                            sourceNode.start(startTime);

                            nextStartTimeRef.current = startTime + audioBuffer.duration;
                            outputSourcesRef.current.add(sourceNode);
                            sourceNode.onended = () => {
                                outputSourcesRef.current.delete(sourceNode);
                                if(outputSourcesRef.current.size === 0) {
                                    setIsAiSpeaking(false);
                                    if(isActive) setStatus('Listening...');
                                }
                            };
                        }
                    },
                    onerror: (e) => {
                        console.error('Live session error:', e);
                        setStatus('An error occurred.');
                        stopConversation();
                    },
                    onclose: () => {
                        setStatus('Connection closed.');
                        setIsActive(false);
                        setIsConnecting(false);
                    },
                }
            });
            sessionPromiseRef.current = sessionPromise;
            sessionRef.current = await sessionPromise;
        } catch (error) {
            console.error('Failed to start conversation:', error);
            setStatus('Failed to start.');
            setIsConnecting(false);
        }
    };

    const stopConversation = () => {
        if (sessionRef.current) {
            sessionRef.current.close();
            sessionRef.current = null;
        }
        sessionPromiseRef.current = null;
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
        if(scriptProcessorRef.current) {
            scriptProcessorRef.current.disconnect();
            scriptProcessorRef.current = null;
        }
        if(mediaStreamSourceRef.current) {
            mediaStreamSourceRef.current.disconnect();
            mediaStreamSourceRef.current = null;
        }
        if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
            audioContextRef.current.close();
        }
        if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
            outputAudioContextRef.current.close();
        }
        stopCamera();
        setIsActive(false);
        setIsConnecting(false);
        setIsAiSpeaking(false);
        setStatus('Tap to speak');
        setTranscription([]);
        setCurrentTurn({ user: '', ai: '' });
        stopAudioPlayback();
    };
    
    const toggleCamera = async () => {
        if (!isActive) {
            setStatus("Start conversation first to use camera.");
            return;
        }
        if (isCameraOn) {
            stopCamera();
            stopConversation();
            startConversation();
        } else {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ video: true });
                videoStreamRef.current = stream;
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                }
                setIsCameraOn(true);
                stopConversation();
                await startConversation();

                frameIntervalRef.current = window.setInterval(() => {
                    if (videoRef.current && canvasRef.current && sessionPromiseRef.current) {
                        const videoEl = videoRef.current;
                        const canvasEl = canvasRef.current;
                        const ctx = canvasEl.getContext('2d');
                        if (!ctx) return;

                        canvasEl.width = videoEl.videoWidth;
                        canvasEl.height = videoEl.videoHeight;
                        ctx.drawImage(videoEl, 0, 0, videoEl.videoWidth, videoEl.videoHeight);
                        
                        canvasEl.toBlob(async (blob) => {
                            if (blob && sessionPromiseRef.current) {
                                const base64Data = await blobToBase64(blob);
                                sessionPromiseRef.current.then((session) => {
                                    session.sendRealtimeInput({
                                        media: { data: base64Data, mimeType: 'image/jpeg' }
                                    });
                                });
                            }
                        }, 'image/jpeg', JPEG_QUALITY);
                    }
                }, 1000 / FRAME_RATE);
            } catch (err) {
                console.error("Error accessing camera:", err);
                setStatus("Couldn't access camera.");
            }
        }
    };

    useEffect(() => {
        return () => {
            stopConversation();
        };
    }, []);

    const getCircleClasses = () => {
        if (isAiSpeaking) return `border-4 border-${accentColor} scale-110`;
        if (isActive) return `border-4 border-green-500`;
        return 'border-4 border-gray-600';
    };

    return (
        <div className="flex flex-col h-full w-full p-6 md:p-8 animate-subtle-fade-in-up relative overflow-hidden">
            {isCameraOn && (
                <div className="floating-video-feed animate-subtle-fade-in">
                    <video ref={videoRef} autoPlay muted />
                </div>
            )}
            <div className="flex items-center shrink-0">
                <Mic className={`w-8 h-8 mr-3 text-${accentColor}`} />
                <h2 className="mode-title">Aura Sync</h2>
            </div>
            
            <div className="flex-1 flex flex-col items-center justify-center text-center relative w-full">
                {/* Responsive interaction circle */}
                <div 
                    className={`
                        relative flex items-center justify-center 
                        rounded-full overflow-hidden shadow-2xl transition-all duration-500 ease-in-out
                        ${getCircleClasses()}
                        ${isAiSpeaking ? 'animate-pulse-glow' : ''}
                        w-48 h-48 md:w-80 md:h-80  /* Automatic Ratio Adjustment for larger screens */
                    `}
                    onClick={isActive ? undefined : startConversation}
                    style={{ 
                        backgroundImage: niharaProfileImage ? `url(${niharaProfileImage})` : 'none',
                        backgroundSize: 'cover',
                        backgroundPosition: 'center'
                    }}
                >
                    {/* Overlay for better icon visibility if image is present */}
                    <div className={`absolute inset-0 ${niharaProfileImage ? 'bg-black/30 backdrop-blur-[2px]' : 'bg-gray-800'}`}></div>

                    {/* Content inside circle */}
                    <div className="relative z-10 text-white drop-shadow-lg">
                        {isConnecting ? (
                            <Loader2 className="w-16 h-16 md:w-24 md:h-24 animate-spin" />
                        ) : isActive ? (
                            isAiSpeaking ? <AudioWaveform className="w-20 h-20 md:w-32 md:h-32 text-white" /> : <Mic className="w-16 h-16 md:w-24 md:h-24 text-white opacity-80" />
                        ) : (
                            <Mic className="w-16 h-16 md:w-24 md:h-24 text-gray-400" />
                        )}
                    </div>
                </div>

                <p className="mt-8 text-xl text-gray-300 font-medium tracking-wide animate-subtle-fade-in">{status}</p>
                
                {isActive && (
                    <div className="flex items-center gap-6 mt-8 animate-subtle-fade-in-up">
                        <button
                            onClick={toggleCamera}
                            className={`flex items-center justify-center px-6 py-3 rounded-full font-bold transition-all duration-300 hover:scale-105 ${isCameraOn ? `bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-500/30` : `bg-white/10 hover:bg-white/20`} text-white border border-white/10 backdrop-blur-md`}
                        >
                            {isCameraOn ? <CameraOff className="mr-2" /> : <Camera className="mr-2" />}
                            {isCameraOn ? 'Stop Cam' : 'Start Cam'}
                        </button>
                        <button
                            onClick={stopConversation}
                            className="flex items-center justify-center px-8 py-3 rounded-full bg-red-600 hover:bg-red-700 text-white font-bold transition-transform duration-200 hover:scale-105 shadow-lg shadow-red-600/30"
                        >
                            <PhoneOff className="mr-3" />
                            End
                        </button>
                    </div>
                )}
            </div>
            
            <canvas ref={canvasRef} className="hidden"></canvas>
            
            <div className="w-full max-w-2xl mx-auto h-32 md:h-40 bg-black/40 backdrop-blur-md rounded-xl mt-auto p-4 overflow-y-auto space-y-3 text-sm border border-white/5 shadow-inner">
                 {transcription.length === 0 && currentTurn.user === '' && currentTurn.ai === '' && (
                    <p className="text-gray-500 text-center italic pt-10">Conversation history...</p>
                )}
                {[...transcription, currentTurn].map((turn, index) => (
                    (turn.user || turn.ai) && (
                        <div key={index} className="space-y-1">
                            {turn.user && (
                                <div className="flex justify-end animate-subtle-fade-in">
                                    <p className="max-w-[85%] bg-white/10 p-2 px-3 rounded-2xl rounded-tr-sm text-gray-200 text-right">{turn.user}</p>
                                </div>
                            )}
                            {turn.ai && (
                                <div className="flex justify-start animate-subtle-fade-in">
                                    <p className={`max-w-[85%] p-2 px-3 rounded-2xl rounded-tl-sm text-white ${isPro ? 'bg-purple-600/40 border border-purple-500/30' : 'bg-blue-600/40 border border-blue-500/30'}`}>{turn.ai}</p>
                                </div>
                            )}
                        </div>
                    )
                ))}
                 <div ref={transcriptionEndRef} />
            </div>
        </div>
    );
};

export default LiveMode;

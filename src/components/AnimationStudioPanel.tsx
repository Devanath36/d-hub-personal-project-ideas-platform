import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  Film,
  ImagePlus,
  Loader2,
  Play,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AnimationCapabilities,
  AnimationGenerationItem,
  fetchAnimationCapabilities,
  generateAnimationVideo,
} from '../services/aiService';
import { getFriendlyErrorMessage } from '../utils/validation';

interface AnimationStudioPanelProps {
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
}

export const AnimationStudioPanel: React.FC<AnimationStudioPanelProps> = ({
  onError,
  onSuccess,
}) => {
  const [capabilities, setCapabilities] = useState<AnimationCapabilities | null>(
    null
  );
  const [loadingCaps, setLoadingCaps] = useState(true);

  const [mode, setMode] = useState<'text' | 'image'>('text');
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [duration, setDuration] = useState<'4s' | '6s' | '8s' | '10s'>('6s');
  const [resolution, setResolution] = useState<'360p' | '720p'>('720p');

  const [imagePreviewUrl, setImagePreviewUrl] = useState('');
  const [imageBase64, setImageBase64] = useState('');
  const [imageMimeType, setImageMimeType] = useState('image/png');
  const [imageFileName, setImageFileName] = useState('');

  const [generating, setGenerating] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [history, setHistory] = useState<AnimationGenerationItem[]>([]);
  const [activeItem, setActiveItem] = useState<AnimationGenerationItem | null>(
    null
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingCaps(true);
    fetchAnimationCapabilities()
      .then((caps) => {
        if (active) setCapabilities(caps);
      })
      .catch(() => {
        if (active) setCapabilities(null);
      })
      .finally(() => {
        if (active) setLoadingCaps(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!generating) {
      setElapsedSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [generating]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      onError('Please select a PNG, JPEG, or WebP reference image.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      onError('Reference image must be 4 MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        onError('Unable to read the selected image file.');
        return;
      }
      setImagePreviewUrl(result);
      setImageBase64(result.slice(commaIdx + 1));
      setImageMimeType(file.type || 'image/png');
      setImageFileName(file.name);
      setGenerationError(null);
    };
    reader.readAsDataURL(file);
  };

  const clearUploadedImage = () => {
    setImagePreviewUrl('');
    setImageBase64('');
    setImageFileName('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPrompt = prompt.trim();
    if (!cleanPrompt) {
      onError('Please enter a prompt describing the animation motion and scene.');
      return;
    }
    if (mode === 'image' && !imageBase64) {
      onError('Please upload a reference image for Image-to-Animation mode.');
      return;
    }

    setGenerating(true);
    setGenerationError(null);
    try {
      const item = await generateAnimationVideo({
        mode,
        prompt: cleanPrompt,
        imageBase64: mode === 'image' ? imageBase64 : undefined,
        imageMimeType: mode === 'image' ? imageMimeType : undefined,
        aspectRatio,
        duration,
        resolution,
      });
      setHistory((prev) => [item, ...prev].slice(0, 12));
      setActiveItem(item);
      onSuccess('Animation generated cleanly.');
    } catch (err) {
      const msg = getFriendlyErrorMessage(err);
      setGenerationError(msg);
      onError(msg);
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = (item: AnimationGenerationItem) => {
    const link = document.createElement('a');
    link.href = item.videoUrl;
    link.download = `dhub-animation-${item.id}.mp4`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* Left Controls */}
      <form
        onSubmit={handleGenerate}
        className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5 shadow-xs"
      >
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Film className="w-4 h-4 text-purple-600" />
              AI Animation Studio
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Text-to-animation &amp; image-to-animation powered by Gemini Omni ({capabilities?.model || 'gemini-omni-1.2-flash'}).
            </p>
          </div>
          {!loadingCaps && capabilities && (
            <span
              className={`px-2 py-0.5 text-[11px] font-semibold rounded border shrink-0 ${
                capabilities.configured
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {capabilities.configured ? 'Paid Tier Model' : 'Key Required'}
            </span>
          )}
        </div>

        {/* Mode Switch */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
          <button
            type="button"
            onClick={() => setMode('text')}
            className={`min-h-[38px] text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'text'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Text-to-Animation
          </button>
          <button
            type="button"
            onClick={() => setMode('image')}
            className={`min-h-[38px] text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'image'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Image-to-Animation
          </button>
        </div>

        {/* Reference Image Upload */}
        {mode === 'image' && (
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Starting Frame Image (PNG, JPG, WebP)
            </label>
            {imagePreviewUrl ? (
              <div className="relative rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
                <img
                  src={imagePreviewUrl}
                  alt={imageFileName || 'Reference frame'}
                  className="w-full max-h-48 object-contain"
                />
                <div className="px-3 py-2 border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
                  <span className="truncate text-slate-600">
                    {imageFileName}
                  </span>
                  <button
                    type="button"
                    onClick={clearUploadedImage}
                    className="inline-flex items-center gap-1 text-red-600 hover:underline cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-6 px-4 rounded-xl border border-dashed border-slate-300 hover:border-indigo-400 bg-slate-50 text-center transition-colors cursor-pointer flex flex-col items-center gap-1.5"
              >
                <ImagePlus className="w-5 h-5 text-slate-500" />
                <span className="text-xs font-medium text-slate-700">
                  Upload reference image (up to 4 MB)
                </span>
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleImageUpload}
              className="hidden"
            />
          </div>
        )}

        {/* Prompt */}
        <div>
          <label
            htmlFor="anim-prompt"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Animation Prompt
          </label>
          <textarea
            id="anim-prompt"
            rows={4}
            maxLength={2000}
            value={prompt}
            disabled={generating}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              mode === 'image'
                ? 'Describe the camera motion and animation (e.g., Smooth parallax zoom-in with subtle light reflections)...'
                : 'Describe the scene, motion, lighting, and visual style (e.g., Clean 3D architectural blueprint rotating smoothly with warm blue and gold highlights)...'
            }
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 resize-y"
          />
        </div>

        {/* Settings */}
        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label
              htmlFor="anim-aspect"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Aspect
            </label>
            <select
              id="anim-aspect"
              value={aspectRatio}
              disabled={generating}
              onChange={(e) => setAspectRatio(e.target.value as '16:9' | '9:16')}
              className="w-full min-h-[40px] px-2.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500"
            >
              <option value="16:9">16:9</option>
              <option value="9:16">9:16</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="anim-duration"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Duration
            </label>
            <select
              id="anim-duration"
              value={duration}
              disabled={generating}
              onChange={(e) =>
                setDuration(e.target.value as '4s' | '6s' | '8s' | '10s')
              }
              className="w-full min-h-[40px] px-2.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500"
            >
              <option value="4s">4s</option>
              <option value="6s">6s</option>
              <option value="8s">8s</option>
              <option value="10s">10s</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="anim-res"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Resolution
            </label>
            <select
              id="anim-res"
              value={resolution}
              disabled={generating}
              onChange={(e) => setResolution(e.target.value as '360p' | '720p')}
              className="w-full min-h-[40px] px-2.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500"
            >
              <option value="720p">720p</option>
              <option value="360p">360p</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={generating || !prompt.trim() || (mode === 'image' && !imageBase64)}
          className="w-full min-h-[44px] px-4 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors cursor-pointer disabled:opacity-45 inline-flex items-center justify-center gap-2 shadow-xs"
        >
          {generating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Generating ({elapsedSeconds}s)...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Generate Animation
            </>
          )}
        </button>

        {generationError && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">Animation API Response</p>
              <p className="leading-relaxed">{generationError}</p>
            </div>
          </div>
        )}
      </form>

      {/* Right: Preview & Session History */}
      <div className="xl:col-span-7 space-y-5">
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Play className="w-4 h-4 text-indigo-600" />
              Animation Preview
            </h3>
            {activeItem && (
              <button
                type="button"
                onClick={() => handleDownload(activeItem)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer shadow-xs"
              >
                <Download className="w-3.5 h-3.5" />
                Download MP4
              </button>
            )}
          </div>

          <div className="p-5">
            {generating ? (
              <div className="aspect-video rounded-xl border border-slate-200 bg-slate-900 text-slate-100 flex flex-col items-center justify-center p-6 text-center space-y-3">
                <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
                <div>
                  <p className="text-sm font-semibold">
                    Rendering animation via Gemini Omni...
                  </p>
                  <p className="text-xs text-slate-400 font-mono tabular-nums mt-1">
                    Elapsed: {elapsedSeconds}s · {aspectRatio} · {duration} · {resolution}
                  </p>
                </div>
              </div>
            ) : activeItem ? (
              <div className="space-y-3">
                <video
                  key={activeItem.id}
                  src={activeItem.videoUrl}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className="w-full max-h-[420px] rounded-xl bg-black border border-slate-200"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <p className="truncate flex-1 min-w-0 font-medium text-slate-800">
                    {activeItem.prompt}
                  </p>
                  <span className="font-mono tabular-nums shrink-0">
                    {activeItem.aspectRatio} · {activeItem.duration} · {activeItem.resolution}
                  </span>
                </div>
              </div>
            ) : (
              <div className="aspect-video rounded-xl border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center p-6 text-center space-y-2">
                <Film className="w-8 h-8 text-slate-400" />
                <p className="text-sm font-medium text-slate-800">
                  No animation rendered yet
                </p>
                <p className="text-xs text-slate-500 max-w-md leading-relaxed">
                  Enter a prompt on the left and click Generate Animation. Only genuine video outputs returned by the configured Gemini Omni backend appear here.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Generation History */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Session History ({history.length})
            </h3>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setHistory([]);
                  setActiveItem(null);
                }}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear History
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <p className="text-xs text-slate-500">
              Generated animations from this session will appear here for quick replay and download.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {history.map((item) => {
                const isSelected = activeItem?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveItem(item)}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                      isSelected
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-indigo-300'
                    }`}
                  >
                    <p className="text-xs font-semibold line-clamp-1">{item.prompt}</p>
                    <p className="text-[11px] font-mono tabular-nums opacity-80">
                      {item.mode === 'image' ? 'Image→Anim' : 'Text→Anim'} ·{' '}
                      {item.aspectRatio} · {item.duration}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

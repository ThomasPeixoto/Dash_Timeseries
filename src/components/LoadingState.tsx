import { AlertCircle, Loader2 } from 'lucide-react';

export function LoadingState({ message = 'Loading model data...' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-slate-500">
      <Loader2 className="w-7 h-7 animate-spin text-teal-600 mb-3" />
      <p className="text-sm font-medium">{message}</p>
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-3 p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-800">
      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
      <div>
        <p className="text-sm font-semibold">Failed to load data</p>
        <p className="text-xs mt-1 font-mono">{message}</p>
      </div>
    </div>
  );
}


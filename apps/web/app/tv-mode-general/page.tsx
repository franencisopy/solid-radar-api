'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

// ========================
// API URL RESOLUTION
// ========================

function resolveApiBaseUrl(): string {
  const env = (process.env.NEXT_PUBLIC_API_URL || "").trim().replace(/\/+$/, "");
  if (env) return env;

  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, "");
  }

  return "";
}

function buildApiUrl(endpoint: string): string {
  const base = resolveApiBaseUrl();
  if (!endpoint.startsWith("/")) endpoint = `/${endpoint}`;
  // If base is empty, fall back to relative (web same-origin only)
  return base ? `${base}${endpoint}` : endpoint;
}

// ========================
// TYPES
// ========================
type Collaborator = {
  id: string;
  name: string;
  avatar?: string;
  activeProjects: number;
  completedProjects: number;
};

type Project = {
  id: string;
  name: string;
  description?: string;
  members?: string[];
  collaborators?: string[];
  dateAccepted?: string;
  dateCompleted?: string;
  url?: string;
};

type FetchResult<T> = 
  | { success: true; data: T }
  | { success: false; error: string };

// ========================
// FETCH HELPER (SIMPLE - SIN BASEURL ENV)
// ========================
async function fetchApi<T>(endpoint: string, timeoutMs = 12000): Promise<FetchResult<T>> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    console.log(`📡 [TV MODE] Fetching: ${endpoint}`);
    
    const res = await fetch(endpoint, { 
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store'
    });

    clearTimeout(timeoutId);

    console.log(`📡 [TV MODE] Response: ${res.status} ${res.statusText}`);

    if (!res.ok) {
      let errorMsg = `HTTP ${res.status}`;
      try {
        const errorData = await res.json();
        errorMsg = errorData.error || errorData.message || errorMsg;
      } catch {
        const text = await res.text();
        if (text) errorMsg = text.substring(0, 200);
      }
      console.error(`❌ [TV MODE] API error:`, errorMsg);
      return { success: false, error: errorMsg };
    }

    const json = await res.json();
    console.log(`✅ [TV MODE] Data received`);

    // Manejar formato { ok: true, data: ... }
    if (json.ok === true && json.data !== undefined) {
      return { success: true, data: json.data as T };
    }

    // Formato directo
    return { success: true, data: json as T };

  } catch (error: any) {
    clearTimeout(timeoutId);
    
    const errorMsg = error.name === 'AbortError' 
      ? 'Request timeout' 
      : error.message || 'Network error';
    
    console.error(`❌ [TV MODE] Fetch error:`, errorMsg);
    
    return { success: false, error: errorMsg };
  }
}

// ========================
// MAIN COMPONENT
// ========================
export default function TvModeGeneralPage() {
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [acceptedProjects, setAcceptedProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(false); // OFF por defecto
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  // ========================
  // FETCH DATA (SOLO CONSUME - NO COMPUTA)
  // ========================
  const fetchData = async () => {
    const apiBase = resolveApiBaseUrl();
    console.log('🔄 [TV MODE] Refreshing data from:', apiBase || 'relative paths');
    setLoading(true);
    setError(null);

    const collabUrl = buildApiUrl('/api/trello-sync');
    const projectsUrl = buildApiUrl('/api/projects-accepted');
    
    console.log('📡 [TV MODE] Collab URL:', collabUrl);
    console.log('📡 [TV MODE] Projects URL:', projectsUrl);

    const [collabResult, projectsResult] = await Promise.allSettled([
      fetchApi<{ collaborators: Collaborator[] }>(collabUrl),
      fetchApi<{ projects: Project[] }>(projectsUrl)
    ]);

    let hasData = false;
    let errors: string[] = [];

    // Procesar colaboradores
    if (collabResult.status === 'fulfilled' && collabResult.value.success) {
      const data = collabResult.value.data;
      
      if ('collaborators' in data && Array.isArray(data.collaborators)) {
        console.log('✅ [TV MODE] Collaborators loaded:', data.collaborators.length);
        setCollaborators(data.collaborators);
        hasData = true;
      } else if (Array.isArray(data)) {
        console.log('✅ [TV MODE] Collaborators loaded (legacy):', data.length);
        setCollaborators(data);
        hasData = true;
      } else {
        console.warn('⚠️ [TV MODE] Unexpected collaborators format');
        errors.push('Formato inválido de colaboradores');
      }
    } else if (collabResult.status === 'fulfilled') {
      errors.push(`Colaboradores: ${collabResult.value.error}`);
    } else {
      errors.push(`Colaboradores: ${collabResult.reason}`);
    }

    // Procesar proyectos aceptados
    if (projectsResult.status === 'fulfilled' && projectsResult.value.success) {
      const data = projectsResult.value.data;
      
      if ('projects' in data && Array.isArray(data.projects)) {
        console.log('✅ [TV MODE] Projects loaded:', data.projects.length);
        setAcceptedProjects(data.projects);
        hasData = true;
      } else if (Array.isArray(data)) {
        console.log('✅ [TV MODE] Projects loaded (legacy):', data.length);
        setAcceptedProjects(data);
        hasData = true;
      } else {
        console.warn('⚠️ [TV MODE] Unexpected projects format');
        errors.push('Formato inválido de proyectos');
      }
    } else if (projectsResult.status === 'fulfilled') {
      errors.push(`Proyectos: ${projectsResult.value.error}`);
    } else {
      errors.push(`Proyectos: ${projectsResult.reason}`);
    }

    // Si no hay datos de ninguna fuente, mostrar error
    if (!hasData) {
      setError(errors.join(' | ') || 'No se pudo cargar ningún dato');
    } else if (errors.length > 0) {
      console.warn('⚠️ [TV MODE] Partial errors:', errors);
    }

    setLastUpdate(new Date());
    setLoading(false);
  };

  // ========================
  // EFFECTS
  // ========================
  
  // Fetch inicial
  useEffect(() => {
    fetchData();
  }, []);

  // Auto-refresh (solo si está activado manualmente)
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      console.log('⏱️ [TV MODE] Auto-refresh triggered');
      fetchData();
    }, 60000); // 60 segundos

    console.log('🟢 [TV MODE] Auto-refresh activado (60s)');
    
    return () => {
      console.log('🔴 [TV MODE] Auto-refresh detenido');
      clearInterval(interval);
    };
  }, [autoRefresh]);

  // ========================
  // RENDER: LOADING
  // ========================
  
  if (loading && collaborators.length === 0 && acceptedProjects.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="w-20 h-20 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-6"></div>
          <p className="text-white text-2xl font-medium">Cargando Modo TV...</p>
        </div>
      </div>
    );
  }

  // ========================
  // RENDER: ERROR (sin datos)
  // ========================

  if (error && collaborators.length === 0 && acceptedProjects.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-8">
        <div className="bg-red-900/30 border-2 border-red-500 rounded-xl p-10 max-w-3xl text-center">
          <div className="text-6xl mb-6">❌</div>
          <h1 className="text-red-400 text-3xl font-bold mb-4">Error de Conexión</h1>
          <p className="text-white text-lg mb-8 opacity-90">{error}</p>
          <div className="flex gap-4 justify-center">
            <button 
              onClick={fetchData}
              className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 rounded-lg font-semibold text-lg transition-colors"
            >
              🔄 Reintentar
            </button>
            <Link 
              href="/"
              className="bg-slate-700 hover:bg-slate-600 text-white px-8 py-4 rounded-lg font-semibold text-lg transition-colors inline-block"
            >
              ← Volver al Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ========================
  // RENDER: MAIN TV VIEW
  // ========================

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white pb-24">
      {/* HEADER */}
      <header className="sticky top-0 z-50 bg-slate-900/95 backdrop-blur-sm border-b border-slate-700 px-8 py-5">
        <div className="flex items-center justify-between max-w-[2000px] mx-auto">
          <div className="flex items-center gap-6">
            <Link 
              href="/"
              className="bg-slate-700 hover:bg-slate-600 text-white px-5 py-3 rounded-lg text-base font-medium transition-colors"
            >
              ← Dashboard
            </Link>
            <h1 className="text-3xl font-bold">📺 Modo TV - Vista de Proyección</h1>
          </div>
          
          <div className="flex items-center gap-4">
            {/* Auto Refresh Toggle (OFF por defecto) */}
            <button
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`px-5 py-3 rounded-lg text-base font-semibold transition-colors ${
                autoRefresh 
                  ? 'bg-green-600 hover:bg-green-700 ring-2 ring-green-400' 
                  : 'bg-slate-700 hover:bg-slate-600 text-slate-300'
              }`}
            >
              {autoRefresh ? '🟢 Auto (60s)' : '⚪ Manual'}
            </button>

            {/* Manual Refresh */}
            <button
              onClick={fetchData}
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-700 disabled:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50 text-white px-6 py-3 rounded-lg text-base font-semibold transition-colors"
            >
              {loading ? '⏳ Cargando...' : '🔄 Actualizar'}
            </button>

            {/* Last Update */}
            {lastUpdate && (
              <div className="bg-slate-800 px-4 py-3 rounded-lg border border-slate-700">
                <span className="text-slate-400 text-sm">Última actualización:</span>
                <span className="text-white text-base font-medium ml-2">
                  {lastUpdate.toLocaleTimeString()}
                </span>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="max-w-[2000px] mx-auto px-8 py-10 space-y-12">
        
        {/* COLABORADORES */}
        <section>
          <h2 className="text-4xl font-bold mb-8 text-blue-400 flex items-center gap-4">
            <span>👥</span>
            <span>Colaboradores Activos</span>
            <span className="text-2xl font-normal text-slate-400">
              ({collaborators.length})
            </span>
          </h2>
          
          {collaborators.length === 0 ? (
            <div className="bg-slate-800/50 border-2 border-dashed border-slate-700 rounded-xl p-12 text-center">
              <div className="text-6xl mb-4 opacity-50">👥</div>
              <p className="text-slate-400 text-2xl">Sin colaboradores activos</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-6">
              {collaborators.map((collab) => (
                <div 
                  key={collab.id}
                  className="bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700 rounded-xl p-6 hover:border-blue-500 hover:shadow-lg hover:shadow-blue-500/20 transition-all"
                >
                  <div className="flex flex-col items-center text-center gap-4">
                    {collab.avatar ? (
                      <img 
                        src={collab.avatar} 
                        alt={collab.name}
                        className="w-20 h-20 rounded-full object-cover ring-4 ring-slate-700"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-3xl font-bold ring-4 ring-slate-700">
                        {collab.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    
                    <div className="w-full">
                      <h3 className="text-xl font-bold text-white mb-4 truncate">
                        {collab.name}
                      </h3>
                      
                      <div className="space-y-3">
                        <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3">
                          <div className="text-blue-400 text-sm mb-1">En Curso</div>
                          <div className="text-3xl font-bold text-blue-400">
                            {collab.activeProjects}
                          </div>
                        </div>
                        <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-3">
                          <div className="text-green-400 text-sm mb-1">Completados</div>
                          <div className="text-2xl font-bold text-green-400">
                            {collab.completedProjects}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* PROYECTOS ACEPTADOS */}
        <section>
          <h2 className="text-4xl font-bold mb-8 text-green-400 flex items-center gap-4">
            <span>✅</span>
            <span>Proyectos Aceptados</span>
            <span className="text-2xl font-normal text-slate-400">
              ({acceptedProjects.length})
            </span>
          </h2>
          
          {acceptedProjects.length === 0 ? (
            <div className="bg-slate-800/50 border-2 border-dashed border-slate-700 rounded-xl p-12 text-center">
              <div className="text-6xl mb-4 opacity-50">📋</div>
              <p className="text-slate-400 text-2xl">Sin proyectos aceptados</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
              {acceptedProjects.map((project) => (
                <div 
                  key={project.id}
                  className="bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700 rounded-xl p-8 hover:border-green-500 hover:shadow-lg hover:shadow-green-500/20 transition-all"
                >
                  <h3 className="text-2xl font-bold text-white mb-4">
                    {project.name}
                  </h3>
                  
                  {project.description && (
                    <p className="text-slate-300 text-base mb-6 line-clamp-3 leading-relaxed">
                      {project.description}
                    </p>
                  )}
                  
                  <div className="space-y-3 text-base">
                    {project.dateAccepted && (
                      <div className="flex items-center gap-3 bg-slate-800/50 px-4 py-2 rounded-lg">
                        <span className="text-slate-400">📅</span>
                        <span className="text-slate-400">Aceptado:</span>
                        <span className="text-white font-medium">
                          {new Date(project.dateAccepted).toLocaleDateString()}
                        </span>
                      </div>
                    )}
                    
                    {(project.collaborators || project.members) && (
                      <div className="flex items-start gap-3 bg-slate-800/50 px-4 py-2 rounded-lg">
                        <span className="text-slate-400">👤</span>
                        <div className="flex-1">
                          <div className="text-slate-400 mb-1">Colaboradores:</div>
                          <div className="text-white font-medium">
                            {(project.collaborators || project.members || []).join(', ')}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

      </main>
    </div>
  );
}

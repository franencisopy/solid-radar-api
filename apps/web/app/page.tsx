'use client';

import { useState, useEffect } from 'react';
import { Users, TrendingUp, AlertCircle, CheckCircle2, RefreshCw, Clock, Package } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import BottomNav from './components/BottomNav';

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

interface Collaborator {
  id: string;
  name: string;
  avatar: string;
  calidadPromedio: number;
  tardiosMes: number;
  activosHoy: number;
  vencenEn24h: number;
  qaMissingCount?: number;
  hasInsufficientQA?: boolean;
  bloqueos?: number;
  estadoOperativo?: string;
  ocupadoHasta?: string | null;
  pptoActivo?: string | null;
  cardsEnProceso?: number;
}

interface AcceptedProject {
  id: string;
  name: string;
  ppto: string | null;
  collaborator: string;
  acceptedDate: string;
}

interface ScoreBreakdown {
  qualityPoints: number;
  latePenalty: number;
  loadPenalty: number;
  dueSoonPenalty: number;
  finalScore: number;
}

function calculateScore(collab: Collaborator): ScoreBreakdown {
  const qualityPoints = (collab.calidadPromedio / 5) * 60;
  const latePenalty = Math.min(25, collab.tardiosMes * 8);
  
  let loadPenalty = 0;
  if (collab.activosHoy >= 8) loadPenalty = 15;
  else if (collab.activosHoy >= 6) loadPenalty = 10;
  else if (collab.activosHoy >= 4) loadPenalty = 5;
  
  const dueSoonPenalty = Math.min(10, collab.vencenEn24h * 5);
  
  const rawScore = qualityPoints - latePenalty - loadPenalty - dueSoonPenalty;
  const finalScore = Math.max(0, Math.min(100, rawScore));
  
  return { qualityPoints, latePenalty, loadPenalty, dueSoonPenalty, finalScore };
}

function getStatus(collab: Collaborator, score: number): 'green' | 'yellow' | 'red' {
  // Immediate red overrides
  if (collab.calidadPromedio < 3.8 || collab.tardiosMes >= 3 || collab.vencenEn24h >= 2) {
    return 'red';
  }
  
  // Yellow minimum if any late deliveries
  if (collab.tardiosMes >= 1) {
    return score >= 75 ? 'yellow' : score >= 50 ? 'yellow' : 'red';
  }
  
  // Normal scoring
  if (score >= 75) return 'green';
  if (score >= 50) return 'yellow';
  return 'red';
}

export default function HomePage() {
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [acceptedProjects, setAcceptedProjects] = useState<AcceptedProject[]>([]);
  const [projectCounts, setProjectCounts] = useState({ today: 0, week: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [autoSync, setAutoSync] = useState(true);

  async function fetchData() {
    try {
      setRefreshing(true);
      const apiBase = resolveApiBaseUrl();
      console.log('🔄 Fetching data from:', apiBase || 'relative paths');
      
      // Fetch collaborators
      const collabUrl = buildApiUrl('/api/trello-sync');
      console.log('📡 Calling:', collabUrl);
      const collabResponse = await fetch(collabUrl, { cache: 'no-store' });
      if (!collabResponse.ok) {
        const errorData = await collabResponse.json().catch(() => ({ error: 'PARSE_ERROR' }));
        console.error('❌ Collaborators fetch error:', collabResponse.status, errorData);
        throw new Error(errorData.message || `Failed to fetch collaborators: ${collabResponse.status}`);
      }
      const collabData = await collabResponse.json();
      
      // Handle new {ok:true, data:{...}} structure
      if (!collabData.ok) {
        throw new Error(collabData.message || collabData.error || 'Failed to fetch collaborators');
      }
      
      console.log('✅ Collaborators fetched:', collabData.data.collaborators.length);
      setCollaborators(collabData.data.collaborators);

      // Fetch accepted projects
      const projectsUrl = buildApiUrl('/api/projects-accepted');
      console.log('📡 Calling:', projectsUrl);
      const projectsResponse = await fetch(projectsUrl, { cache: 'no-store' });
      if (!projectsResponse.ok) {
        const errorData = await projectsResponse.json().catch(() => ({ error: 'PARSE_ERROR' }));
        console.error('❌ Projects fetch error:', projectsResponse.status, errorData);
        throw new Error(errorData.message || `Failed to fetch projects: ${projectsResponse.status}`);
      }
      const projectsData = await projectsResponse.json();
      
      // Handle new {ok:true, data:{...}} structure
      if (!projectsData.ok) {
        throw new Error(projectsData.message || projectsData.error || 'Failed to fetch projects');
      }
      
      console.log('✅ Projects fetched:', projectsData.data.projects.length);
      console.log('📊 Counts:', projectsData.data.counts);
      
      setAcceptedProjects(projectsData.data.projects);
      setProjectCounts(projectsData.data.counts);

      setError(null);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      console.error('❌ Fetch error:', errorMessage);
      setError(errorMessage);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    fetchData();
    // Auto-sync every 1 minute if enabled
    if (autoSync) {
      const interval = setInterval(fetchData, 1 * 60 * 1000);
      return () => clearInterval(interval);
    }
  }, [autoSync]);

  const stats = {
    disponibles: collaborators.filter(c => c.estadoOperativo === 'Disponible').length,
    ocupados: collaborators.filter(c => 
      c.estadoOperativo === 'Ocupado' || c.estadoOperativo === 'Ocupado (fuera de horario)'
    ).length,
    noDisponibles: collaborators.filter(c => c.estadoOperativo === 'No disponible').length,
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-blue-900 to-purple-950 flex items-center justify-center">
        <div className="text-white text-xl animate-pulse">Cargando datos de Trello...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-blue-900 to-purple-950 flex items-center justify-center p-4">
        <div className="text-center max-w-md">
          <div className="text-6xl mb-4">⚠️</div>
          <div className="text-red-400 text-lg mb-4 break-words">{error}</div>
          <button
            onClick={() => {
              setLoading(true);
              fetchData();
            }}
            className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-3 rounded-lg transition-colors flex items-center gap-2 mx-auto"
          >
            <RefreshCw className="w-5 h-5" />
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-blue-900 to-purple-950 text-white pb-20">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600/40 to-purple-600/40 backdrop-blur-lg border-b border-blue-400/30 sticky top-0 z-40 shadow-lg shadow-blue-500/20">
        <div className="px-4 py-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Image 
                src="/assets/solid_logo_cmyk_2020.png" 
                alt="SOLID Logo" 
                width={80} 
                height={80}
                className="object-contain drop-shadow-2xl"
              />
              <div>
                <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-200 to-purple-200 bg-clip-text text-transparent">
                  SOLID Radar
                </h1>
                <p className="text-sm text-blue-200 mt-1">Enterprise Performance Intelligence</p>
              </div>
            </div>
            <button
              onClick={fetchData}
              disabled={refreshing}
              className="bg-blue-500/30 hover:bg-blue-500/50 backdrop-blur border border-blue-400/50 rounded-full p-3 transition-all disabled:opacity-50 shadow-lg"
              title="Sincronizar con Trello"
            >
              <RefreshCw className={`w-5 h-5 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Auto-Sync Badge */}
          <div className="mt-4">
            <button
              onClick={() => setAutoSync(!autoSync)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm transition-all shadow-lg ${
                autoSync
                  ? 'bg-green-500/30 text-green-200 border border-green-400/50 shadow-green-500/30'
                  : 'bg-blue-500/20 text-blue-200 border border-blue-400/40'
              }`}
            >
              <RefreshCw className={`w-4 h-4 ${autoSync ? 'animate-spin' : ''}`} />
              {autoSync ? 'Auto-Sync ON' : 'Auto-Sync OFF'}
            </button>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="px-4 py-6">
        {/* Proyectos Aceptados */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="bg-gradient-to-br from-green-500/30 to-emerald-500/30 backdrop-blur rounded-xl p-4 border border-green-400/50 shadow-lg shadow-green-500/20">
            <div className="flex items-center gap-2 mb-2">
              <Package className="w-5 h-5 text-green-300" />
              <span className="text-sm text-green-200">Hoy</span>
            </div>
            <div className="text-3xl font-bold text-green-300">{projectCounts.today}</div>
            <div className="text-xs text-green-200 mt-1">proyectos aceptados</div>
          </div>

          <div className="bg-gradient-to-br from-green-500/30 to-emerald-500/30 backdrop-blur rounded-xl p-4 border border-green-400/50 shadow-lg shadow-green-500/20">
            <div className="flex items-center gap-2 mb-2">
              <Package className="w-5 h-5 text-green-300" />
              <span className="text-sm text-green-200">Esta Semana</span>
            </div>
            <div className="text-3xl font-bold text-green-300">{projectCounts.week}</div>
            <div className="text-xs text-green-200 mt-1">proyectos aceptados</div>
          </div>
        </div>

        {/* Disponibilidad */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="bg-gradient-to-br from-blue-500/30 to-cyan-500/30 backdrop-blur rounded-xl p-4 border border-blue-400/50 shadow-lg shadow-blue-500/20">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle2 className="w-5 h-5 text-blue-300" />
              <span className="text-sm text-blue-200">Disponibles</span>
            </div>
            <div className="text-3xl font-bold text-blue-300">{stats.disponibles}</div>
          </div>

          <div className="bg-gradient-to-br from-yellow-500/30 to-amber-500/30 backdrop-blur rounded-xl p-4 border border-yellow-400/50 shadow-lg shadow-yellow-500/20">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="w-5 h-5 text-yellow-300" />
              <span className="text-sm text-yellow-200">Ocupados</span>
            </div>
            <div className="text-3xl font-bold text-yellow-300">{stats.ocupados}</div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-red-500/30 to-rose-500/30 backdrop-blur rounded-xl p-4 border border-red-400/50 mb-6 shadow-lg shadow-red-500/20">
          <div className="flex items-center gap-2 mb-2">
            <AlertCircle className="w-5 h-5 text-red-300" />
            <span className="text-sm text-red-200">No Disponibles</span>
          </div>
          <div className="text-3xl font-bold text-red-300">{stats.noDisponibles}</div>
        </div>

        {/* Últimos Proyectos Aceptados */}
        {acceptedProjects.length > 0 && (
          <div className="mb-6">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <Package className="w-6 h-6 text-green-400" />
              Últimos Proyectos Aceptados
            </h2>
            <div className="space-y-2">
              {acceptedProjects.map((project) => (
                <div
                  key={project.id}
                  className="bg-gradient-to-r from-green-500/20 to-emerald-500/20 backdrop-blur rounded-lg p-3 border border-green-400/30"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm text-white truncate mb-1">
                        {project.name}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-green-200">
                        <span className="flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          {project.collaborator}
                        </span>
                        {project.ppto && (
                          <span className="bg-green-500/30 px-2 py-0.5 rounded border border-green-400/40">
                            PPTO {project.ppto}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-xs text-green-300 whitespace-nowrap">
                      {new Date(project.acceptedDate).toLocaleDateString('es-ES', { 
                        month: 'short', 
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Collaborators List */}
        <div className="space-y-3">
          <h2 className="text-xl font-bold mb-4">Colaboradores</h2>
          {collaborators.map((collab) => {
            const breakdown = calculateScore(collab);
            const status = getStatus(collab, breakdown.finalScore);
            
            const statusColors = {
              green: 'from-green-500/30 to-green-600/30 border-green-500/50',
              yellow: 'from-yellow-500/30 to-yellow-600/30 border-yellow-500/50',
              red: 'from-red-500/30 to-red-600/30 border-red-500/50',
            };

            const statusBg = {
              green: 'bg-green-500',
              yellow: 'bg-yellow-500',
              red: 'bg-red-500',
            };

            const availabilityColors = {
              'Disponible': 'bg-green-500/30 text-green-200 border-green-400/50',
              'Ocupado': 'bg-yellow-500/30 text-yellow-200 border-yellow-400/50',
              'Ocupado (fuera de horario)': 'bg-orange-500/30 text-orange-200 border-orange-400/50',
              'No disponible': 'bg-red-500/30 text-red-200 border-red-400/50',
            };

            return (
              <Link
                key={collab.id}
                href={`/tv-mode-general?collaborator=${encodeURIComponent(collab.name)}`}
                className={`block bg-gradient-to-r ${statusColors[status]} backdrop-blur rounded-xl p-4 border-2 transition-transform active:scale-98 shadow-lg`}
              >
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0">
                    <img
                      src={collab.avatar}
                      alt={collab.name}
                      className="w-14 h-14 rounded-full border-2 border-white/30 object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <h3 className="font-bold text-lg truncate">{collab.name}</h3>
                      <span className={`${statusBg[status]} text-white text-xs px-2 py-0.5 rounded-full font-bold`}>
                        {breakdown.finalScore}/100
                      </span>
                      {collab.hasInsufficientQA && (
                        <span className="bg-orange-500/50 text-orange-100 text-xs px-2 py-0.5 rounded border border-orange-400">
                          ⚠️ QA insuficiente
                        </span>
                      )}
                    </div>

                    {/* Availability & PPTO badges */}
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {collab.estadoOperativo && (
                        <span className={`text-xs px-2 py-0.5 rounded border ${availabilityColors[collab.estadoOperativo as keyof typeof availabilityColors] || 'bg-gray-500/30 text-gray-200 border-gray-400/50'}`}>
                          {collab.estadoOperativo === 'Ocupado' && collab.ocupadoHasta 
                            ? `Ocupado hasta ${collab.ocupadoHasta}` 
                            : collab.estadoOperativo === 'Ocupado' && !collab.ocupadoHasta
                            ? 'Ocupado (sin vencimiento)'
                            : collab.estadoOperativo}
                        </span>
                      )}
                      {collab.pptoActivo && (
                        <span className="bg-blue-500/30 text-blue-200 text-xs px-2 py-0.5 rounded border border-blue-400/40">
                          {collab.pptoActivo}
                        </span>
                      )}
                    </div>
                    
                    {/* Score breakdown badges */}
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      <span className="bg-blue-500/30 text-blue-200 text-xs px-2 py-0.5 rounded border border-blue-400/40">
                        📊 Calidad: +{Math.round(breakdown.qualityPoints)}pts
                      </span>
                      {breakdown.latePenalty > 0 && (
                        <span className="bg-red-500/30 text-red-200 text-xs px-2 py-0.5 rounded border border-red-400/40">
                          ⏰ Tardíos: -{breakdown.latePenalty}pts
                        </span>
                      )}
                      {breakdown.loadPenalty > 0 && (
                        <span className="bg-orange-500/30 text-orange-200 text-xs px-2 py-0.5 rounded border border-orange-400/40">
                          📋 Carga: -{breakdown.loadPenalty}pts
                        </span>
                      )}
                      {breakdown.dueSoonPenalty > 0 && (
                        <span className="bg-purple-500/30 text-purple-200 text-xs px-2 py-0.5 rounded border border-purple-400/40">
                          ⚡ Vencen: -{breakdown.dueSoonPenalty}pts
                        </span>
                      )}
                    </div>

                    {/* Counters */}
                    <div className="flex gap-3 text-xs text-gray-300 flex-wrap">
                      <span>⭐ {collab.calidadPromedio.toFixed(1)}/5</span>
                      <span>📦 {collab.activosHoy} activos</span>
                      {collab.tardiosMes > 0 && (
                        <span className="text-red-300">⏱️ {collab.tardiosMes} tardíos</span>
                      )}
                      {collab.vencenEn24h > 0 && (
                        <span className="text-yellow-300">🔔 {collab.vencenEn24h} vencen</span>
                      )}
                      {(collab.qaMissingCount ?? 0) > 0 && (
                        <span className="text-orange-300">❓ {collab.qaMissingCount} sin QA</span>
                      )}
                    </div>

                    {/* Diagnostic info */}
                    <div className="mt-2 text-xs text-gray-400 bg-black/20 rounded px-2 py-1">
                      📈 Score = Calidad({Math.round(breakdown.qualityPoints)}) - Tardíos({breakdown.latePenalty}) - Carga({breakdown.loadPenalty}) - Vencen({breakdown.dueSoonPenalty}) = {breakdown.finalScore}
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      <BottomNav />
    </div>
  );
}

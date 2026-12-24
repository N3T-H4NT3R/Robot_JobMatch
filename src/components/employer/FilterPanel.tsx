import { Search, Filter, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { DEFAULT_SEARCH_CRITERIA, SearchCriteria } from "@/lib/api/services/employer";

interface FilterPanelProps {
  criteria: SearchCriteria;
  availableSkills: string[];
  onChange: (newCriteria: SearchCriteria) => void;
  mobileDrawer?: boolean;
}

export function FilterPanel({ criteria, availableSkills, onChange, mobileDrawer = false }: FilterPanelProps) {
  return (
    <div className={mobileDrawer ? "h-full overflow-y-auto overscroll-contain bg-white p-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" : "sticky top-24 max-h-[83dvh] overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white p-5 shadow-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"}>
      <div className="flex items-center gap-2 font-semibold text-slate-900 mb-6 border-b border-slate-100 pb-4">
        <Filter className="w-5 h-5 text-primary-600" />
        Filter Candidates
      </div>

      <div className="space-y-6">
        {/* Keyword Search */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">Keyword Search</label>
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input 
              type="text" 
              value={criteria.query}
              onChange={(e) => onChange({...criteria, query: e.target.value})}
              placeholder="Name, skill, or role..." 
              className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            />
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">Skills</label>
          {availableSkills.length ? <div className="max-h-44 space-y-1 overflow-y-auto overscroll-contain rounded-lg border border-slate-200 p-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {availableSkills.map((skill) => {
              const selected = criteria.skills.includes(skill);
              return <label key={skill} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-50">
                <input type="checkbox" checked={selected} onChange={(event) => onChange({ ...criteria, skills: event.target.checked ? [...criteria.skills, skill] : criteria.skills.filter((item) => item !== skill) })} className="h-4 w-4 rounded border-slate-300 accent-primary-600" />
                <span>{skill}</span>
              </label>;
            })}
          </div> : <p className="rounded-lg border border-dashed border-slate-200 px-3 py-2 text-xs text-slate-500">Candidate skills will appear here.</p>}
          {criteria.skills.length > 0 && <p className="mt-1 text-xs text-slate-500">Matches candidates with any selected skill.</p>}
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="candidate-min-age">Age range</label>
          <div className="grid grid-cols-2 gap-2">
            <input
              id="candidate-min-age"
              type="number"
              min="18"
              max="100"
              value={criteria.minAge}
              onChange={(e) => onChange({ ...criteria, minAge: e.target.value === "" ? "" : Number(e.target.value) })}
              placeholder="Min age"
              aria-label="Minimum candidate age"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            <input
              type="number"
              min="18"
              max="100"
              value={criteria.maxAge}
              onChange={(e) => onChange({ ...criteria, maxAge: e.target.value === "" ? "" : Number(e.target.value) })}
              placeholder="Max age"
              aria-label="Maximum candidate age"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="candidate-gender">Gender</label>
          <select
            id="candidate-gender"
            value={criteria.gender}
            onChange={(e) => onChange({ ...criteria, gender: e.target.value as SearchCriteria["gender"] })}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="">Any gender</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
          </select>
        </div>

        {/* Professional Category */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">Category</label>
          <div className="relative">
            <select 
              value={criteria.category}
              onChange={(e) => onChange({...criteria, category: e.target.value})}
              className="w-full appearance-none px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="">All Categories</option>
              <option value="Registered Nurse">Registered Nurse</option>
              <option value="Caregiver">Caregiver</option>
              <option value="Midwife">Midwife</option>
              <option value="Lab Technician">Lab Technician</option>
              <option value="Physician">Physician</option>
            </select>
            <ChevronDown className="w-4 h-4 absolute right-3 top-3 text-slate-400 pointer-events-none" />
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="candidate-address">Address</label>
          <input
            id="candidate-address"
            type="search"
            value={criteria.address}
            onChange={(e) => onChange({ ...criteria, address: e.target.value })}
            placeholder="Search address or area..."
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">Qualification</label>
          <select
            value={criteria.qualification}
            onChange={(e) => onChange({ ...criteria, qualification: e.target.value })}
            className="w-full appearance-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="">Any qualification</option>
            <option value="BSc">Bachelor&apos;s degree</option>
            <option value="Diploma">Diploma</option>
            <option value="Certificate">Certificate</option>
          </select>
        </div>

        {/* Experience */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">Min. Experience: {criteria.minExperience} yrs</label>
          <input 
            type="range" 
            min="0" max="10" step="1" 
            value={criteria.minExperience}
            onChange={(e) => onChange({...criteria, minExperience: parseInt(e.target.value)})}
            className="w-full accent-primary-600"
          />
          <div className="flex justify-between text-xs text-slate-500 mt-1">
            <span>0 yrs</span>
            <span>5 yrs</span>
            <span>10+ yrs</span>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">Work arrangement</label>
          <select
            value={criteria.workArrangement}
            onChange={(e) => onChange({ ...criteria, workArrangement: e.target.value as SearchCriteria["workArrangement"] })}
            className="w-full appearance-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="">Any arrangement</option>
            <option value="Full-time">Full-time</option>
            <option value="Part-time">Part-time</option>
            <option value="Contract">Contract</option>
            <option value="Shift Work">Shift work</option>
          </select>
        </div>

        <Button 
          variant="ghost" 
          className="w-full text-slate-500"
          onClick={() => onChange(DEFAULT_SEARCH_CRITERIA)}
        >
          Clear All Filters
        </Button>
      </div>
    </div>
  );
}

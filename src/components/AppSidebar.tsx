import {
  LayoutDashboard,
  Database,
  Wand2,
  Brain,
  MessageSquare,
  FileStack,
  BarChart3,
  GitCompare,
  Link as LinkIcon,
  Download,
  Shield,
  LogOut,
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useNavigate, Link } from "react-router-dom";
import { useAuth, getInitials } from "@/hooks/useAuth";
import { toast } from "sonner";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";

const mainItems = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Datasets", url: "/datasets", icon: Database },
  { title: "Preprocessing", url: "/preprocessing", icon: Wand2 },
  { title: "Model Training", url: "/training", icon: Brain },
  { title: "Predictions", url: "/predictions", icon: MessageSquare },
  { title: "Batch Predict", url: "/batch", icon: FileStack },
];

const analysisItems = [
  { title: "Visualizations", url: "/visualizations", icon: BarChart3 },
  { title: "Model Compare", url: "/compare", icon: GitCompare },
  { title: "Compare Datasets", url: "/compare-datasets", icon: GitCompare },
];

const systemItems = [
  { title: "Kaggle Bookmarks", url: "/kaggle", icon: LinkIcon },
  { title: "Export", url: "/export", icon: Download },
  { title: "Admin", url: "/admin", icon: Shield },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
    toast.success("Signed out");
    navigate("/login");
  };

  const renderItems = (items: typeof mainItems) =>
    items.map((item) => (
      <SidebarMenuItem key={item.title}>
        <SidebarMenuButton asChild>
          <NavLink
            to={item.url}
            end={item.url === "/"}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors"
            activeClassName="bg-sidebar-accent text-primary font-medium shadow-glow"
          >
            <item.icon className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="text-sm">{item.title}</span>}
          </NavLink>
        </SidebarMenuButton>
      </SidebarMenuItem>
    ));

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="p-4">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg gradient-primary flex items-center justify-center shrink-0">
            <Brain className="h-4 w-4 text-primary-foreground" />
          </div>
          {!collapsed && (
            <div>
              <h1 className="text-sm font-bold text-foreground tracking-tight">SentimentScope</h1>
              <p className="text-[10px] text-muted-foreground">AI Sentiment Analysis</p>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-2">
        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] uppercase tracking-widest text-muted-foreground/60 px-3">
            Core
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>{renderItems(mainItems)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] uppercase tracking-widest text-muted-foreground/60 px-3">
            Analysis
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>{renderItems(analysisItems)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] uppercase tracking-widest text-muted-foreground/60 px-3">
            System
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>{renderItems(systemItems)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-3">
        {!collapsed && (
          <div className="glass rounded-lg p-3">
            {user ? (
              <div className="flex items-center gap-2">
                <Link to="/profile" className="h-7 w-7 rounded-full bg-accent/20 flex items-center justify-center overflow-hidden shrink-0">
                  {user.avatar ? (
                    <img src={user.avatar} alt={user.name} className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-xs font-medium text-accent">{getInitials(user.name)}</span>
                  )}
                </Link>
                <Link to="/profile" className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-foreground truncate">{user.name}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{user.email}</p>
                </Link>
                <button onClick={handleLogout} aria-label="Sign out">
                  <LogOut className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground cursor-pointer" />
                </button>
              </div>
            ) : (
              <Link to="/login" className="flex items-center justify-center text-xs font-medium text-muted-foreground hover:text-foreground">
                Sign in
              </Link>
            )}
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}

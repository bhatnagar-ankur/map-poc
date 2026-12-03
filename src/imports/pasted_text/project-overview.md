1. Project Overview
Project Name
Interactive World Map Location Explorer
Objective
Design an interactive world map experience that allows users to:
Select countries, states, cities, and sub-locations.
View location details dynamically.
Explore location information through tabs.
Filter information using department-based dropdowns.
Navigate seamlessly across different geographic levels.
Access information through click, hover, and zoom interactions.
2. User Goals
Primary Goals
Quickly locate a geographical area.
View detailed information about a selected location.
Switch between departments.
Compare information across multiple locations.
Explore sub-locations within a region.
Business Goals
Centralized location management.
Easy data visualization.
Faster access to regional information.
Improved operational monitoring.
3. Information Architecture
World Map
│
├── Continent
│
├── Country
│   │
│   ├── State / Province
│   │   │
│   │   ├── City
│   │   │   │
│   │   │   ├── Sub-location
│   │   │   ├── Facilities
│   │   │   ├── Offices
│   │   │   └── Assets
│
└── Department Filter
    ├── Operations
    ├── Sales
    ├── Finance
    ├── HR
    ├── Logistics
    └── IT
4. Screen Layout Structure
Desktop Layout (1440px)
-----------------------------------------------------
| Header                                            |
-----------------------------------------------------
| Left Panel |          Interactive Map             |
|            |                                      |
|            |                                      |
|            |                                      |
-----------------------------------------------------
Layout Distribution
Section	Width
Left Information Panel	30%
Interactive Map	70%
5. Components
Header
Contains:
Logo
Search Bar
Department Dropdown
Notifications
User Profile
------------------------------------------------
| Logo | Search | Department ▼ | User |
------------------------------------------------
6. Interactive World Map
Default State
Shows:
Continents
Country boundaries
Zoom controls
Interactions
Hover
When hovering over a location:
Display:
Location Name
Quick Stats Tooltip
Example:
India
120 Facilities
35 Offices
Visual Feedback
Highlight Border
Increase Opacity
Subtle Glow
Click Interaction
Upon clicking a country:
Map Behavior
Zoom into selected country.
Reveal states/provinces.
Highlight selected region.
Information Panel Update
Left panel updates instantly.
7. Multi-Level Navigation
Level 1
World
↓
Level 2
Country
↓
Level 3
State
↓
Level 4
City
↓
Level 5
Sub-location
Breadcrumb Navigation
World > India > Karnataka > Bangalore > Whitefield
Allows easy back navigation.
8. Left Information Panel
Dynamic Content Area
Updates based on selected location.
Location Summary Card
Contains:
Basic Information
Location Name
Region
Country
Time Zone
Status
Example:
Bangalore
Karnataka, India
Active
UTC +5:30
KPI Cards
Facilities      Employees
120             4,500
Projects        Revenue
85              $25M
9. Tab System
Below Summary Section.
Tabs
Overview
Assets
Facilities
Employees
Reports
Analytics
Tab 1: Overview
Displays:
Description
Location statistics
Key metrics
Tab 2: Assets
Displays:
Buildings
Warehouses
Equipment
Tab 3: Facilities
Displays:
Facility Name
Type
Status
Tab 4: Employees
Displays:
Total Staff
Teams
Department Split
Tab 5: Reports
Displays:
Reports
Documents
Historical Data
Tab 6: Analytics
Displays:
Charts
Performance Metrics
Trends
10. Department Dropdown
Placement
Top-right area of map.
Department ▼
Options
All Departments
Operations
HR
Finance
IT
Sales
Logistics
Behavior
When selected:
Map updates automatically.
Example:
Selecting:
Operations
Shows only operational locations.
11. Search Functionality
Search Targets
Users can search:
Country
State
City
Facility
Office
Auto Suggest
Example:
Ban...
Suggestions:
Bangalore
Bankura
Bandung
12. Map Interaction States
Default
Normal location.
Hover
Highlighted border.
Selected
Primary brand color.
Disabled
Greyed out.
Alert State
Red indicator.
Warning State
Yellow indicator.
13. Sub-Location Exploration
Example:
India
 └ Karnataka
     └ Bangalore
         ├ Whitefield
         ├ Electronic City
         ├ Marathahalli
         └ Koramangala
Clicking Bangalore reveals all sub-locations.
Users can:
Hover for preview.
Click for details.
Zoom into area.
14. Figma Design System
Colors
Primary
#0066FF
Secondary
#0F172A
Success
#22C55E
Warning
#F59E0B
Error
#EF4444
Typography
Heading
Inter Bold
32px
Section Heading
Inter SemiBold
20px
Body
Inter Regular
14px
Caption
Inter Regular
12px
15. Figma Component Library
Create reusable components:
Buttons
Primary
Secondary
Ghost
Dropdowns
Default
Hover
Open
Selected
Tabs
Active
Inactive
Cards
Summary Card
KPI Card
Information Card
Map Markers
Default
Hover
Selected
Alert
16. Prototype Flow in Figma
Flow 1
World Map
→ Hover Country
→ Tooltip
Flow 2
Country Click
→ Zoom to Country
→ Left Panel Updates
Flow 3
State Click
→ Zoom to State
→ Show Cities
Flow 4
City Click
→ Show Sub-locations
Flow 5
Sub-location Click
→ Open Detail View
Flow 6
Department Change
→ Refresh Map Data
→ Update Left Panel
17. UX Best Practices
Maintain Context
Always keep:
Breadcrumb visible.
Selected location highlighted.
Progressive Disclosure
Show details gradually:
Country → State → City → Sub-location.
Performance
Lazy load map layers.
Load data on demand.
Accessibility
Keyboard navigation.
WCAG-compliant contrast.
Tooltip alternatives.
Screen reader labels.
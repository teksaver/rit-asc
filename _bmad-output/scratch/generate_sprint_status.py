import re
import yaml
from pathlib import Path
import datetime

epics_file = Path('/Users/stenier/Progra/RouteIn/_bmad-output/planning-artifacts/epics.md')
stories_dir = Path('/Users/stenier/Progra/RouteIn/_bmad-output/implementation-artifacts')
status_file = stories_dir / 'sprint-status.yaml'

def kebab_case(s):
    # Remove accents
    import unicodedata
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode('utf-8')
    s = re.sub(r'[^a-zA-Z0-9\s-]', '', s)
    s = re.sub(r'[\s]+', '-', s)
    return s.lower().strip('-')

content = epics_file.read_text()
development_status = {}

# Parse epics
for epic_match in re.finditer(r'^###? Epic (\d+)\s*:\s*(.*?)(?:\s*—.*|\s*`.*`|\s*)$', content, re.MULTILINE):
    epic_num = epic_match.group(1)
    development_status[f"epic-{epic_num}"] = 'backlog'

# Parse stories
for story_match in re.finditer(r'^[*]*Story (\d+)\.(\d+)\s*:\s*(.*?)(?:\s*`.*`|\s*)$', content, re.MULTILINE):
    epic_num = story_match.group(1)
    story_num = story_match.group(2)
    title = story_match.group(3).strip()
    # Remove markers from title if any
    title = re.sub(r'`\[.*?\]`', '', title).strip()
    title = re.sub(r'\s*\([^)]*\)', '', title).strip()
    key = f"{epic_num}-{story_num}-{kebab_case(title)}"
    
    # insert story right after the last story of this epic or the epic itself
    epic_key = f"epic-{epic_num}"
    
    # We will build an ordered dict later, let's just collect for now
    if epic_key not in development_status:
        development_status[epic_key] = 'backlog'
    development_status[key] = 'backlog'

# Parse existing status to preserve
existing_action_items = []
existing_status = {}
if status_file.exists():
    try:
        data = yaml.safe_load(status_file.read_text())
        existing_status = data.get('development_status', {})
        existing_action_items = data.get('action_items', [])
    except Exception as e:
        print("Error reading existing status:", e)

# Order items
ordered_status = {}
current_epic = None
for k in development_status.keys():
    if k.startswith('epic-') and not k.endswith('-retrospective'):
        current_epic = k
        ordered_status[k] = existing_status.get(k, 'backlog')
    elif k.startswith(current_epic.replace('epic-', '') + '-'):
        # story
        # Check if file exists
        story_files = list(stories_dir.glob(f"{k}*.md"))
        detected_status = 'ready-for-dev' if story_files else 'backlog'
        
        ex_stat = existing_status.get(k, 'backlog')
        # Upgrade logic
        priorities = {'backlog': 0, 'ready-for-dev': 1, 'in-progress': 2, 'review': 3, 'done': 4}
        if priorities.get(ex_stat, 0) > priorities.get(detected_status, 0):
            ordered_status[k] = ex_stat
        else:
            ordered_status[k] = detected_status
            
# add retrospectives
for epic_num in set(re.findall(r'epic-(\d+)', " ".join(ordered_status.keys()))):
    retro_key = f"epic-{epic_num}-retrospective"
    retro_file = list(stories_dir.glob(f"epic-{epic_num}-retro*.md"))
    if retro_file:
        ordered_status[retro_key] = 'done'
    else:
        ordered_status[retro_key] = existing_status.get(retro_key, 'optional')

# Reorder correctly
final_status = {}
for i in range(1, 20):
    epic_k = f"epic-{i}"
    if epic_k in ordered_status:
        final_status[epic_k] = ordered_status[epic_k]
        for k, v in ordered_status.items():
            if k.startswith(f"{i}-"):
                final_status[k] = v
        final_status[f"epic-{i}-retrospective"] = ordered_status[f"epic-{i}-retrospective"]

# Update epic status based on stories
for i in range(1, 20):
    epic_k = f"epic-{i}"
    if epic_k in final_status:
        stories = [v for k, v in final_status.items() if k.startswith(f"{i}-")]
        if stories:
            if all(s == 'done' for s in stories):
                final_status[epic_k] = 'done'
            elif any(s != 'backlog' for s in stories):
                final_status[epic_k] = 'in-progress'

date_str = datetime.datetime.now().strftime('%Y-%m-%d')

yaml_content = f"""# generated: {date_str}
# last_updated: {date_str}
# project: RouteIn
# project_key: NOKEY
# tracking_system: file-system
# story_location: {stories_dir}

# STATUS DEFINITIONS:
# ==================
# Epic Status:
#   - backlog: Epic not yet started
#   - in-progress: Epic actively being worked on
#   - done: All stories in epic completed
#
# Epic Status Transitions:
#   - backlog → in-progress: Automatically when first story is created (via create-story)
#   - in-progress → done: Manually when all stories reach 'done' status
#
# Story Status:
#   - backlog: Story only exists in epic file
#   - ready-for-dev: Story file created in stories folder
#   - in-progress: Developer actively working on implementation
#   - review: Ready for code review (via Dev's code-review workflow)
#   - done: Story completed
#
# Retrospective Status:
#   - optional: Can be completed but not required
#   - done: Retrospective has been completed
#
# Action Item Status:
#   - open: Committed during a retrospective, not yet addressed
#   - in-progress: Actively being worked on
#   - done: Completed
#
# WORKFLOW NOTES:
# ===============
# - Epic transitions to 'in-progress' automatically when first story is created
# - Stories can be worked in parallel if team capacity allows
# - Developer typically creates next story after previous one is 'done' to incorporate learnings
# - Dev moves story to 'review', then runs code-review (fresh context, different LLM recommended)
# - Retrospective appends its action items to action_items; sprint-status surfaces open ones

generated: {date_str}
last_updated: {date_str}
project: RouteIn
project_key: NOKEY
tracking_system: file-system
story_location: {stories_dir}

development_status:
"""
for k, v in final_status.items():
    yaml_content += f"  {k}: {v}\n"

if existing_action_items:
    yaml_content += "\naction_items:\n"
    for item in existing_action_items:
        yaml_content += f"  - epic: {item['epic']}\n"
        yaml_content += f"    action: \"{item['action']}\"\n"
        yaml_content += f"    owner: \"{item['owner']}\"\n"
        yaml_content += f"    status: {item['status']}\n"
        if 'note' in item:
            yaml_content += f"    note: \"{item['note'].replace('\"', '\\\"')}\"\n"

status_file.write_text(yaml_content)

print(f"Total Epics: {len([k for k in final_status if k.startswith('epic-') and not k.endswith('retrospective')])}")
print(f"Total Stories: {len([k for k in final_status if re.match(r'^\d+-\d+', k)])}")
print(f"Epics In Progress: {len([v for k, v in final_status.items() if k.startswith('epic-') and not k.endswith('retrospective') and v == 'in-progress'])}")
print(f"Stories Completed: {len([v for k, v in final_status.items() if re.match(r'^\d+-\d+', k) and v == 'done'])}")

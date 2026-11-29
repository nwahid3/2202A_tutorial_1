//get the HTML elements once so every function can use them
let fileInput = document.getElementById("fileInput");
let errorMessage = document.getElementById("errorMessage");
let sortSelect = document.getElementById("sortSelect");
let courseList = document.getElementById("courseList");
let courseDetails = document.getElementById("courseDetails");

//each filter links a drop-down to the Course field it filters on. adding a new filter only needs a new entry here and a <select> in the HTML
let filters = [
    { select: document.getElementById("departmentFilter"), field: "department", isNumeric: false },
    { select: document.getElementById("levelFilter"), field: "level", isNumeric: true },
    { select: document.getElementById("creditsFilter"), field: "credits", isNumeric: true },
    { select: document.getElementById("instructorFilter"), field: "instructor", isNumeric: false }
];

//every course loaded from the file. empty until a file is chosen
let allCourses = [];

//read the chosen file with FileReader. onload runs once the whole file has been read as text
function handleFileSelect(event)
{
    let file = event.target.files[0]; //files is a list, but the input only allows one file
    if(!file) //user closed the file picker without choosing anything
    {
        return;
    }
    let reader = new FileReader();
    reader.onload = () => loadCourses(reader.result); //reader.result holds the file's text
    reader.onerror = () => showError("Could not read the file.");
    reader.readAsText(file);
}

//parse the file text and turn each object into a Course. any problem is shown on the page instead of crashing the program
function loadCourses(fileText)
{
    try
    {
        if(fileText.trim() === "")
        {
            throw new Error("The file is empty.");
        }

        let parsedData;
        try
        {
            parsedData = JSON.parse(fileText);
        }
        catch
        {
            throw new Error("Invalid JSON file format."); //replace the built-in parse message with a clearer one
        }

        if(!Array.isArray(parsedData))
        {
            throw new Error("The JSON file must contain an array of courses.");
        }

        //skip entries that aren't objects (e.g. numbers, strings, null) since they can't be turned into a course
        let validEntries = parsedData.filter(entry => typeof entry === "object" && entry !== null && !Array.isArray(entry));
        if(validEntries.length === 0)
        {
            throw new Error("No valid courses were found in the file.");
        }

        allCourses = validEntries.map(entry => new Course(entry)); //turn each plain object into a Course
        showError(""); //"" clears any old error message
        sortSelect.value = "none"; //reset the sort so a new file starts in its original order
        populateFilters();
        updateCourseList();
    }
    catch(error)
    {
        //clear out the old data so the page doesn't show courses from a previous file next to the error
        allCourses = [];
        populateFilters();
        updateCourseList();
        showError(error.message);
    }
}

function showError(message) //show a message under the file input. passing "" hides it
{
    errorMessage.textContent = message;
}

//clear the list and add one <li> per course. each one shows the details when clicked
function displayCourseList(courses)
{
    courseList.replaceChildren(); //remove any old courses before adding the new ones

    courses.forEach(course =>
    {
        let listItem = document.createElement("li");
        listItem.textContent = course.getDisplayValue("id");
        //the arrow function remembers which course it belongs to (closure), so each <li> opens its own course
        listItem.addEventListener("click", () => showCourseDetails(course));
        courseList.appendChild(listItem);
    });
}

//fill the details panel with one course's information
function showCourseDetails(course)
{
    courseDetails.replaceChildren(); //remove the old details (or the placeholder text)

    let heading = document.createElement("h3");
    heading.textContent = course.getDisplayValue("id");
    courseDetails.appendChild(heading);

    //one paragraph per field with the label in bold, e.g. "Title: Intro to CS"
    course.getDetailRows().forEach(([label, value]) =>
    {
        let row = document.createElement("p");
        let labelElement = document.createElement("strong");
        labelElement.textContent = `${label}: `;
        row.append(labelElement, value); //append can add an element and plain text at the same time
        courseDetails.appendChild(row);
    });

    let description = document.createElement("p");
    description.textContent = course.getDisplayValue("description");
    courseDetails.appendChild(description);
}

//fill each filter drop-down with the unique values found in the loaded courses. Set removes duplicates
function populateFilters()
{
    filters.forEach(({ select, field, isNumeric }) =>
    {
        let uniqueValues = [...new Set(allCourses.map(course => course.getDisplayValue(field)))];

        //sort numbers by value and text alphabetically. "N/A" (missing) always goes last
        uniqueValues.sort((a, b) =>
        {
            if(a === "N/A" || b === "N/A")
            {
                return (a === "N/A") - (b === "N/A"); //true - false = 1 moves "N/A" after the other value
            }
            return isNumeric ? Number(a) - Number(b) : a.localeCompare(b);
        });

        select.replaceChildren(); //remove the old options before adding the new ones
        ["All", ...uniqueValues].forEach(value =>
        {
            let option = document.createElement("option");
            option.value = value;
            option.textContent = value;
            select.appendChild(option);
        });
    });
}

//return only the courses that match every selected filter. a filter set to "All" lets every course through
function getFilteredCourses()
{
    return allCourses.filter(course =>
        filters.every(({ select, field }) => select.value === "All" || course.getDisplayValue(field) === select.value)
    );
}

//compare two text values for sorting. missing values (null) go to the end no matter the direction
function compareText(a, b, direction)
{
    if(a === null || b === null)
    {
        return (a === null) - (b === null);
    }
    return a.localeCompare(b, undefined, { numeric: true }) * direction; //numeric: true sorts "CS99" before "CS100"
}

//compare two semester sort values. missing/invalid semesters go to the end no matter the direction
function compareSemester(a, b, direction)
{
    if(a === null || b === null)
    {
        return (a === null) - (b === null);
    }
    return (a - b) * direction;
}

//sort the courses based on the "Sort By" drop-down. sorts a copy so the original array keeps its file order for "None"
function sortCourses(courses)
{
    let [sortField, sortOrder] = sortSelect.value.split("-"); //e.g. "title-desc" -> ["title", "desc"]
    if(sortField === "none")
    {
        return courses;
    }
    let direction = sortOrder === "desc" ? -1 : 1; //multiplying by -1 flips the order

    return [...courses].sort((courseA, courseB) =>
    {
        if(sortField === "semester")
        {
            return compareSemester(courseA.semesterSortValue, courseB.semesterSortValue, direction);
        }
        return compareText(courseA[sortField], courseB[sortField], direction); //sortField is "id" or "title", which are both getters
    });
}

//rebuild the course list using the current filters and sort
function updateCourseList()
{
    let coursesToShow = sortCourses(getFilteredCourses()); //filter first, then sort what's left
    displayCourseList(coursesToShow);

    if(coursesToShow.length === 0 && allCourses.length > 0) //courses were loaded but none match the filters
    {
        let emptyMessage = document.createElement("li");
        emptyMessage.textContent = "No courses match the selected filters.";
        courseList.appendChild(emptyMessage);
    }
}

//"change" fires when the user picks a file
fileInput.addEventListener("change", handleFileSelect);

//re-filter the list whenever any filter drop-down changes
filters.forEach(({ select }) => select.addEventListener("change", updateCourseList));

//re-sort the list whenever the sort option changes
sortSelect.addEventListener("change", updateCourseList);